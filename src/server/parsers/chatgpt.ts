/**
 * Parser para el formato de export de ChatGPT
 * 
 * Procesa conversations.json y reconstruye las conversaciones completas
 * en orden cronológico correcto.
 */

import { Conversation, Message, ConversationNode } from '../../shared/types';
import fs from 'fs';
import path from 'path';

export interface ChatGPTExport {
  title: string;
  create_time: number;
  update_time: number;
  mapping: Record<string, ChatGPTNode>;
  moderation_results: unknown[];
}

export interface ChatGPTNode {
  id: string;
  message?: ChatGPTMessage;
  parent?: string;
  children: string[];
}

export interface ChatGPTMessage {
  id: string;
  author: {
    role: string;
    name?: string;
  };
  create_time: number;
  update_time?: number;
  content: {
    content_type: string;
    parts: string[];
  };
  status: string;
  end_turn?: boolean;
  weight: number;
  metadata: Record<string, unknown>;
}

/**
 * Parsea el archivo conversations.json de ChatGPT
 */
export function parseConversationsJson(filePath: string): Conversation[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data: ChatGPTExport = JSON.parse(content);

  // ChatGPT puede exportar múltiples conversaciones en un array
  // o una sola conversación como objeto
  const exports: ChatGPTExport[] = Array.isArray(data) ? data : [data];

  return exports.map(exportData => parseSingleConversation(exportData));
}

/**
 * Parsea una sola conversación y reconstruye el hilo completo
 */
function parseSingleConversation(exportData: ChatGPTExport): Conversation {
  const conversationId = Object.keys(exportData.mapping)[0] || 'unknown';
  
  // Reconstruir el hilo de mensajes en orden correcto
  const messages = reconstructMessageThread(exportData.mapping);

  return {
    id: conversationId,
    title: exportData.title || 'Untitled',
    createdAt: new Date(exportData.create_time * 1000).toISOString(),
    updatedAt: new Date(exportData.update_time * 1000).toISOString(),
    mapping: normalizeMapping(exportData.mapping),
    messages,
  };
}

/**
 * Reconstruye el hilo de mensajes siguiendo la estructura de parent/children
 */
function reconstructMessageThread(
  mapping: Record<string, ChatGPTNode>
): Message[] {
  const messages: Message[] = [];
  const visited = new Set<string>();

  // Encontrar el nodo raíz (sin parent)
  const rootNodes = Object.values(mapping).filter(node => !node.parent);
  
  if (rootNodes.length === 0) {
    // Si no hay raíz, tomar el primer nodo
    const firstNode = Object.values(mapping)[0];
    if (firstNode) {
      traverseNode(firstNode.id, mapping, messages, visited);
    }
  } else {
    // Procesar desde cada raíz
    for (const root of rootNodes) {
      traverseNode(root.id, mapping, messages, visited);
    }
  }

  // Ordenar por tiempo de creación
  return messages.sort((a, b) => a.create_time - b.create_time);
}

/**
 * Recorre recursivamente los nodos del árbol de conversación
 */
function traverseNode(
  nodeId: string,
  mapping: Record<string, ChatGPTNode>,
  messages: Message[],
  visited: Set<string>
): void {
  if (visited.has(nodeId)) {
    return; // Evitar ciclos
  }

  visited.add(nodeId);
  const node = mapping[nodeId];

  if (!node) {
    return;
  }

  // Si el nodo tiene un mensaje, agregarlo
  if (node.message) {
    const message: Message = {
      id: node.message.id,
      role: normalizeRole(node.message.author.role),
      content: {
        content_type: node.message.content.content_type,
        parts: node.message.content.parts || [],
      },
      author: node.message.author,
      create_time: node.message.create_time,
      update_time: node.message.update_time,
    };
    messages.push(message);
  }

  // Procesar hijos en orden
  if (node.children && node.children.length > 0) {
    for (const childId of node.children) {
      traverseNode(childId, mapping, messages, visited);
    }
  }
}

/**
 * Normaliza el rol del mensaje
 */
function normalizeRole(role: string): 'user' | 'assistant' | 'system' {
  const normalized = role.toLowerCase();
  if (normalized === 'user' || normalized === 'human') {
    return 'user';
  }
  if (normalized === 'assistant' || normalized === 'chatgpt' || normalized === 'gpt') {
    return 'assistant';
  }
  return 'system';
}

/**
 * Normaliza el mapping para nuestro formato interno
 */
function normalizeMapping(
  mapping: Record<string, ChatGPTNode>
): Record<string, ConversationNode> {
  const normalized: Record<string, ConversationNode> = {};

  for (const [id, node] of Object.entries(mapping)) {
    normalized[id] = {
      id,
      parent: node.parent,
      children: node.children || [],
      message: node.message ? {
        id: node.message.id,
        role: normalizeRole(node.message.author.role),
        content: {
          content_type: node.message.content.content_type,
          parts: node.message.content.parts || [],
        },
        author: node.message.author,
        create_time: node.message.create_time,
        update_time: node.message.update_time,
      } : undefined,
    };
  }

  return normalized;
}

/**
 * Valida que un archivo sea un export válido de ChatGPT
 */
export function validateChatGPTExport(filePath: string): boolean {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);
    
    // Verificar estructura básica
    const exports = Array.isArray(data) ? data : [data];
    
    return exports.every(exp => 
      exp.mapping && 
      typeof exp.mapping === 'object' &&
      (exp.title !== undefined || exp.create_time !== undefined)
    );
  } catch {
    return false;
  }
}
