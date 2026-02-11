/**
 * Tipos fundamentales del sistema
 * 
 * Estos tipos definen el modelo de datos común usado en todo el sistema.
 * Son inmutables y versionados.
 */

import { z } from 'zod';

/**
 * Descriptor de input para detección
 */
export const InputDescriptorSchema = z.object({
  path: z.string().describe('Ruta completa al archivo'),
  name: z.string().describe('Nombre del archivo'),
  size: z.number().describe('Tamaño en bytes'),
  extension: z.string().optional().describe('Extensión del archivo'),
  mimeType: z.string().optional().describe('Tipo MIME detectado'),
  magicBytes: z.string().optional().describe('Primeros bytes del archivo (hex)'),
  hash: z.string().optional().describe('Hash SHA256 del archivo'),
});

export type InputDescriptor = z.infer<typeof InputDescriptorSchema>;

/**
 * Resultado de detección
 */
export const DetectionResultSchema = z.object({
  canProcess: z.boolean(),
  confidence: z.number().min(0).max(1).describe('Nivel de confianza 0-1'),
  reason: z.string().describe('Razón de la detección'),
  detectedType: z.string().optional().describe('Tipo detectado'),
});

export type DetectionResult = z.infer<typeof DetectionResultSchema>;

/**
 * Contexto de batch durante procesamiento
 */
export const BatchContextSchema = z.object({
  batchId: z.string().uuid(),
  inputPath: z.string(),
  workDir: z.string(),
  originalDir: z.string(),
  extractedDir: z.string(),
  normalizedDir: z.string(),
  curatedDir: z.string(),
});

export type BatchContext = z.infer<typeof BatchContextSchema>;

/**
 * Resultado de extracción
 */
export const ExtractionResultSchema = z.object({
  success: z.boolean(),
  filesExtracted: z.number(),
  manifest: z.array(z.object({
    path: z.string(),
    type: z.string(),
    size: z.number(),
    metadata: z.record(z.unknown()).optional(),
  })),
  errors: z.array(z.string()).optional(),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

/**
 * Estados posibles de un batch
 */
export const BatchStatusSchema = z.enum([
  'received',
  'validated',
  'extracting',
  'extracted',
  'normalizing',
  'normalized',
  'curating',
  'completed',
  'failed',
]);

export type BatchStatus = z.infer<typeof BatchStatusSchema>;

/**
 * Metadatos iniciales de un batch
 */
export const BatchMetadataSchema = z.object({
  originalName: z.string(),
  inputType: z.string(),
  sizeBytes: z.number(),
  hashSha256: z.string(),
  detectedAt: z.string().datetime(),
  ingestorUsed: z.string(),
});

export type BatchMetadata = z.infer<typeof BatchMetadataSchema>;

/**
 * Datos asociados a cada cambio de estado
 */
export type StatusData = {
  received: { reason: string };
  validated: { reason: string; ingestor: string };
  extracting: { startedAt: string };
  extracted: { completedAt: string; filesExtracted: number; durationMs: number };
  normalizing: { startedAt: string };
  normalized: { completedAt: string; itemsCount: number; durationMs: number };
  curating: { startedAt: string };
  completed: { completedAt: string; itemsCount: number; outputPath: string };
  failed: { error: string; stage: string; timestamp: string };
};

/**
 * Estado completo de un batch
 */
export const BatchStateSchema = z.object({
  $schema: z.string().optional(),
  batch_id: z.string().uuid(),
  system: z.object({
    app_version: z.string(),
    hostname: z.string(),
    started_at: z.string().datetime(),
  }),
  input: z.object({
    type: z.string(),
    source_path: z.string(),
    original_name: z.string(),
    size_bytes: z.number(),
    hash_sha256: z.string(),
    detected_at: z.string().datetime(),
  }),
  processing: z.object({
    ingestor_used: z.string(),
    stages: z.array(z.object({
      name: z.string(),
      status: z.enum(['pending', 'running', 'completed', 'failed']),
      started_at: z.string().datetime().optional(),
      completed_at: z.string().datetime().optional(),
      duration_ms: z.number().optional(),
      metrics: z.record(z.unknown()).optional(),
    })),
    current_stage: z.string().optional(),
    progress_percentage: z.number().min(0).max(100).optional(),
  }),
  output: z.object({
    items_count: z.number(),
    output_path: z.string().optional(),
    available_at: z.string().datetime().optional(),
  }),
  errors: z.array(z.string()),
  timestamps: z.object({
    created: z.string().datetime(),
    last_updated: z.string().datetime(),
  }),
  status: BatchStatusSchema,
  status_history: z.array(z.object({
    status: BatchStatusSchema,
    at: z.string().datetime(),
    reason: z.string(),
  })),
});

export type BatchState = z.infer<typeof BatchStateSchema>;

/**
 * Item curado normalizado
 */
export const CuratedItemSchema = z.object({
  id: z.string().uuid(),
  sourceId: z.string(),
  contentType: z.string(),
  content: z.unknown(),
  metadata: z.object({
    originalPath: z.string(),
    extractedAt: z.string(),
    normalizedAt: z.string(),
    version: z.number(),
  }).catchall(z.unknown()), // Permite propiedades extra (chatgptExport, arrayIndex, chunkIndex, etc.)
  extractedAt: z.string().datetime(),
  normalizedAt: z.string().datetime(),
  version: z.number(),
});

export type CuratedItem = z.infer<typeof CuratedItemSchema>;
