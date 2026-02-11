/**
 * Motor de curación de memoria
 * 
 * Extrae elementos atómicos de las conversaciones:
 * - Decisiones
 * - Errores / Lecciones
 * - Tareas abiertas
 * - Patrones
 * - Hechos estables
 * 
 * Regla: una idea = un documento
 */

import { Conversation, Message, CuratedItem, SourceReference } from '../../shared/types';
import { v4 as uuidv4 } from 'uuid';

export interface CurationOptions {
  minConfidence?: number;
  extractDecisions?: boolean;
  extractMistakes?: boolean;
  extractOpenLoops?: boolean;
  extractPatterns?: boolean;
}

/**
 * Cura una conversación completa y extrae elementos de memoria
 */
export function curateConversation(
  conversation: Conversation,
  batchId: string,
  options: CurationOptions = {}
): CuratedItem[] {
  const items: CuratedItem[] = [];
  const {
    minConfidence = 0.3,
    extractDecisions = true,
    extractMistakes = true,
    extractOpenLoops = true,
    extractPatterns = true,
  } = options;

  const messages = conversation.messages;

  // Procesar cada turno de conversación (user + assistant)
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i];
    const source: SourceReference = {
      batchId,
      conversationId: conversation.id,
      messageIds: [message.id],
      turnIndex: Math.floor(i / 2), // Aproximación: cada 2 mensajes = 1 turno
    };

    // Extraer decisiones
    if (extractDecisions && message.role === 'assistant') {
      const decisions = extractDecisionsFromMessage(message, source);
      items.push(...decisions);
    }

    // Extraer errores y lecciones
    if (extractMistakes && message.role === 'assistant') {
      const mistakes = extractMistakesFromMessage(message, source);
      items.push(...mistakes);
    }

    // Extraer tareas abiertas
    if (extractOpenLoops) {
      const loops = extractOpenLoopsFromMessage(message, source);
      items.push(...loops);
    }
  }

  // Extraer patrones (requiere análisis de toda la conversación)
  if (extractPatterns) {
    const patterns = extractPatternsFromConversation(conversation, batchId);
    items.push(...patterns);
  }

  // Filtrar por confianza mínima
  return items.filter(item => item.confidence >= minConfidence);
}

/**
 * Extrae decisiones de un mensaje
 * 
 * Busca frases que indican decisiones:
 * - "decidí", "voy a", "haré", "implementaré"
 * - "elegí", "opté por"
 */
function extractDecisionsFromMessage(
  message: Message,
  source: SourceReference
): CuratedItem[] {
  const items: CuratedItem[] = [];
  const content = getMessageText(message);

  if (!content) {
    return items;
  }

  // Patrones simples para detectar decisiones
  const decisionPatterns = [
    /decid[íi] (?:que|hacer|implementar|usar|elegir)/i,
    /voy a (?:implementar|hacer|usar|crear|construir)/i,
    /(?:eleg[íi]|opt[ée] por|seleccion[ée])/i,
    /(?:har[ée]|implementar[ée]|construir[ée])/i,
  ];

  const sentences = content.split(/[.!?]\s+/);

  for (const sentence of sentences) {
    for (const pattern of decisionPatterns) {
      if (pattern.test(sentence)) {
        items.push({
          id: uuidv4(),
          type: 'decision',
          content: sentence.trim(),
          source,
          createdAt: new Date().toISOString(),
          tags: ['auto-curated', 'decision'],
          status: 'active',
          confidence: 0.6, // Confianza media para decisiones automáticas
          metadata: {
            pattern: pattern.toString(),
          },
        });
        break; // Una decisión por frase
      }
    }
  }

  return items;
}

/**
 * Extrae errores y lecciones aprendidas
 * 
 * Busca frases que indican errores o aprendizajes:
 * - "error", "fallé", "no funcionó"
 * - "aprendí", "me di cuenta", "lección"
 */
function extractMistakesFromMessage(
  message: Message,
  source: SourceReference
): CuratedItem[] {
  const items: CuratedItem[] = [];
  const content = getMessageText(message);

  if (!content) {
    return items;
  }

  const mistakePatterns = [
    /(?:error|fall[ée]|no funcion[óo]|problema)/i,
    /(?:aprend[íi]|me di cuenta|lecci[óo]n|mejor pr[áa]ctica)/i,
  ];

  const sentences = content.split(/[.!?]\s+/);

  for (const sentence of sentences) {
    if (mistakePatterns.some(p => p.test(sentence))) {
      const isLesson = /(?:aprend|lecci|mejor pr)/i.test(sentence);
      
      items.push({
        id: uuidv4(),
        type: isLesson ? 'lesson' : 'mistake',
        content: sentence.trim(),
        source,
        createdAt: new Date().toISOString(),
        tags: ['auto-curated', isLesson ? 'lesson' : 'mistake'],
        status: 'active',
        confidence: 0.5,
        metadata: {
          detectedAs: isLesson ? 'lesson' : 'mistake',
        },
      });
    }
  }

  return items;
}

/**
 * Extrae tareas abiertas / loops abiertos
 * 
 * Busca frases que indican tareas pendientes:
 * - "pendiente", "por hacer", "TODO", "FIXME"
 * - "necesito", "debo", "falta"
 */
function extractOpenLoopsFromMessage(
  message: Message,
  source: SourceReference
): CuratedItem[] {
  const items: CuratedItem[] = [];
  const content = getMessageText(message);

  if (!content) {
    return items;
  }

  const loopPatterns = [
    /(?:TODO|FIXME|PENDIENTE|por hacer)/i,
    /(?:necesito|debo|falta|pendiente de)/i,
    /(?:a[úu]n no|todav[íi]a no|sin hacer)/i,
  ];

  const sentences = content.split(/[.!?]\s+/);

  for (const sentence of sentences) {
    if (loopPatterns.some(p => p.test(sentence))) {
      items.push({
        id: uuidv4(),
        type: 'open_loop',
        content: sentence.trim(),
        source,
        createdAt: new Date().toISOString(),
        tags: ['auto-curated', 'open-loop'],
        status: 'active',
        confidence: 0.7, // Alta confianza para loops abiertos
        metadata: {},
      });
    }
  }

  return items;
}

/**
 * Extrae patrones de toda la conversación
 * 
 * Identifica repeticiones y patrones comunes
 */
function extractPatternsFromConversation(
  conversation: Conversation,
  batchId: string
): CuratedItem[] {
  const items: CuratedItem[] = [];
  
  // Análisis simple: buscar palabras/frases repetidas
  const wordCounts = new Map<string, number>();
  const allText = conversation.messages
    .map(m => getMessageText(m))
    .filter(Boolean)
    .join(' ');

  const words = allText.toLowerCase().split(/\s+/);
  
  for (const word of words) {
    if (word.length > 4) { // Solo palabras significativas
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }
  }

  // Identificar palabras que aparecen frecuentemente (posibles patrones)
  const threshold = Math.max(5, words.length / 50); // Al menos 5 o 2% del texto
  
  for (const [word, count] of wordCounts.entries()) {
    if (count >= threshold) {
      const source: SourceReference = {
        batchId,
        conversationId: conversation.id,
        messageIds: conversation.messages.map(m => m.id),
      };

      items.push({
        id: uuidv4(),
        type: 'pattern',
        content: `Patrón frecuente: "${word}" (aparece ${count} veces)`,
        source,
        createdAt: new Date().toISOString(),
        tags: ['auto-curated', 'pattern'],
        status: 'active',
        confidence: Math.min(0.8, count / threshold / 10), // Confianza basada en frecuencia
        metadata: {
          pattern: word,
          frequency: count,
        },
      });
    }
  }

  return items;
}

/**
 * Obtiene el texto plano de un mensaje
 */
function getMessageText(message: Message): string {
  if (message.content.content_type === 'text') {
    return message.content.parts.join(' ');
  }
  return '';
}
