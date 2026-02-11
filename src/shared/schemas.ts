/**
 * Esquemas de validación con Zod
 */
import { z } from 'zod';

export const BatchStatusSchema = z.enum(['pending', 'processing', 'curated', 'indexed', 'error']);

export const SourceReferenceSchema = z.object({
  batchId: z.string().uuid(),
  conversationId: z.string(),
  messageIds: z.array(z.string()),
  turnIndex: z.number().optional(),
});

export const CuratedItemTypeSchema = z.enum([
  'decision',
  'mistake',
  'lesson',
  'open_loop',
  'pattern',
  'fact',
]);

export const CuratedItemSchema = z.object({
  id: z.string().uuid(),
  type: CuratedItemTypeSchema,
  content: z.string().min(1),
  source: SourceReferenceSchema,
  createdAt: z.string().datetime(),
  tags: z.array(z.string()),
  status: z.enum(['active', 'deprecated']),
  confidence: z.number().min(0).max(1),
  metadata: z.record(z.unknown()).optional(),
});

export const BatchSchema = z.object({
  id: z.string().uuid(),
  filename: z.string(),
  status: BatchStatusSchema,
  uploadedAt: z.string().datetime(),
  processedAt: z.string().datetime().optional(),
  curatedAt: z.string().datetime().optional(),
  indexedAt: z.string().datetime().optional(),
  error: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});
