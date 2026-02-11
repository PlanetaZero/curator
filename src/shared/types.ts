/**
 * Tipos compartidos entre frontend y backend
 */

export interface Batch {
  id: string;
  filename: string;
  status: BatchStatus;
  uploadedAt: string;
  processedAt?: string;
  curatedAt?: string;
  indexedAt?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export type BatchStatus = 'pending' | 'processing' | 'curated' | 'indexed' | 'error';

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mapping: Record<string, ConversationNode>;
  // Reconstrucción completa del hilo
  messages: Message[];
}

export interface ConversationNode {
  id: string;
  message?: Message;
  parent?: string;
  children: string[];
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: MessageContent;
  author?: {
    role: string;
    name?: string;
  };
  create_time: number;
  update_time?: number;
}

export interface MessageContent {
  content_type: string;
  parts: string[];
}

/**
 * Elementos curados extraídos de las conversaciones
 */
export interface CuratedItem {
  id: string;
  type: CuratedItemType;
  content: string;
  source: SourceReference;
  createdAt: string;
  tags: string[];
  status: 'active' | 'deprecated';
  confidence: number; // 0-1
  metadata?: Record<string, unknown>;
}

export type CuratedItemType = 
  | 'decision'
  | 'mistake'
  | 'lesson'
  | 'open_loop'
  | 'pattern'
  | 'fact';

export interface SourceReference {
  batchId: string;
  conversationId: string;
  messageIds: string[];
  turnIndex?: number;
}

/**
 * Decisiones extraídas
 */
export interface Decision extends CuratedItem {
  type: 'decision';
  context: string;
  rationale?: string;
  alternatives?: string[];
}

/**
 * Errores y lecciones aprendidas
 */
export interface Mistake extends CuratedItem {
  type: 'mistake' | 'lesson';
  error: string;
  solution?: string;
  impact?: string;
}

/**
 * Tareas abiertas / loops abiertos
 */
export interface OpenLoop extends CuratedItem {
  type: 'open_loop';
  description: string;
  priority?: 'low' | 'medium' | 'high';
  deadline?: string;
}

/**
 * Patrones identificados
 */
export interface Pattern extends CuratedItem {
  type: 'pattern';
  pattern: string;
  examples: string[];
  frequency?: number;
}

/**
 * Respuestas de API
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface BatchStatusResponse {
  batch: Batch;
  stats: {
    conversations: number;
    curatedItems: number;
    indexedItems: number;
  };
}

export interface MemoryItem {
  id: string;
  type: CuratedItemType;
  content: string;
  source: SourceReference;
  createdAt: string;
  tags: string[];
  status: string;
  vectorId?: string;
}
