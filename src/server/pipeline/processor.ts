/**
 * Pipeline de procesamiento principal
 * 
 * Orquesta todo el flujo:
 * ZIP → extracción → parsing → curación → indexación
 */

import path from 'path';
import fs from 'fs';
import db from '../db';
import { extractZip, cleanupTempDir } from '../processors/zip';
import { parseConversationsJson } from '../parsers/chatgpt';
import { curateConversation } from '../curation/curator';
import { insertCuratedItem, initializeCollections } from '../qdrant/client';
import { Batch, Conversation } from '../../shared/types';

const ARCHIVE_DIR = process.env.ARCHIVE_DIR || './data/archive';
const TEMP_DIR = process.env.TEMP_DIR || './data/temp';

/**
 * Procesa un batch completo desde el ZIP hasta la indexación
 */
export async function processBatch(batchId: string): Promise<void> {
  // Obtener información del batch
  const batch = db.prepare('SELECT * FROM batches WHERE id = ?').get(batchId) as any;
  
  if (!batch) {
    throw new Error(`Batch ${batchId} no encontrado`);
  }

  if (batch.status !== 'pending') {
    throw new Error(`Batch ${batchId} no está en estado pending`);
  }

  // Actualizar estado a processing
  updateBatchStatus(batchId, 'processing');

  try {
    // 1. Extraer ZIP
    const zipPath = path.join(process.env.INBOX_DIR || './data/inbox', batch.filename);
    const extractDir = path.join(TEMP_DIR, batchId);
    
    console.log(`[${batchId}] Extrayendo ZIP...`);
    const { conversationsPath, extractedDir } = await extractZip(zipPath, extractDir);

    // 2. Parsear conversaciones
    console.log(`[${batchId}] Parseando conversaciones...`);
    const conversations = parseConversationsJson(conversationsPath);

    // 3. Guardar conversaciones como archivo histórico
    console.log(`[${batchId}] Guardando archivo histórico...`);
    const archivePath = await saveConversationsArchive(batchId, conversations);

    // 4. Registrar conversaciones en DB
    console.log(`[${batchId}] Registrando conversaciones...`);
    for (const conv of conversations) {
      db.prepare(`
        INSERT INTO conversations (id, batch_id, title, created_at, updated_at, file_path, message_count)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        conv.id,
        batchId,
        conv.title,
        conv.createdAt,
        conv.updatedAt,
        archivePath,
        conv.messages.length
      );
    }

    // 5. Curar cada conversación
    console.log(`[${batchId}] Curando conversaciones...`);
    const allCuratedItems: any[] = [];

    for (const conversation of conversations) {
      const items = curateConversation(conversation, batchId);
      
      // Guardar items curados en DB
      for (const item of items) {
        db.prepare(`
          INSERT INTO curated_items (
            id, batch_id, conversation_id, type, content,
            source_message_ids, turn_index, tags, status, confidence, metadata
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          item.id,
          item.source.batchId,
          item.source.conversationId,
          item.type,
          item.content,
          JSON.stringify(item.source.messageIds),
          item.source.turnIndex || null,
          JSON.stringify(item.tags),
          item.status,
          item.confidence,
          item.metadata ? JSON.stringify(item.metadata) : null
        );

        allCuratedItems.push(item);
      }
    }

    // Marcar como curado
    updateBatchStatus(batchId, 'curated');
    db.prepare('UPDATE batches SET curated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), batchId);

    // 6. Indexar en Qdrant
    console.log(`[${batchId}] Indexando en Qdrant...`);
    await initializeCollections();

    for (const item of allCuratedItems) {
      // TODO: Generar embeddings aquí si tienes un modelo local
      // Por ahora insertamos sin embedding real
      await insertCuratedItem(item);
    }

    // Marcar como indexado
    updateBatchStatus(batchId, 'indexed');
    db.prepare('UPDATE batches SET indexed_at = ? WHERE id = ?')
      .run(new Date().toISOString(), batchId);

    // Limpiar directorio temporal
    cleanupTempDir(extractedDir);

    console.log(`[${batchId}] Procesamiento completado`);
  } catch (error: any) {
    console.error(`[${batchId}] Error en procesamiento:`, error);
    updateBatchStatus(batchId, 'error', error.message);
    throw error;
  }
}

/**
 * Guarda las conversaciones como archivo histórico (solo lectura)
 */
async function saveConversationsArchive(
  batchId: string,
  conversations: Conversation[]
): Promise<string> {
  if (!fs.existsSync(ARCHIVE_DIR)) {
    fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
  }

  const archivePath = path.join(ARCHIVE_DIR, `${batchId}_conversations.json`);
  fs.writeFileSync(archivePath, JSON.stringify(conversations, null, 2), 'utf-8');

  return archivePath;
}

/**
 * Actualiza el estado de un batch
 */
function updateBatchStatus(
  batchId: string,
  status: Batch['status'],
  error?: string
): void {
  const updates: string[] = ['status = ?'];
  const values: any[] = [status];

  if (status === 'processing') {
    updates.push('processed_at = ?');
    values.push(new Date().toISOString());
  }

  if (error) {
    updates.push('error = ?');
    values.push(error);
  } else {
    updates.push('error = NULL');
  }

  values.push(batchId);

  db.prepare(`
    UPDATE batches 
    SET ${updates.join(', ')}
    WHERE id = ?
  `).run(...values);
}

/**
 * Procesa batches pendientes automáticamente
 */
export async function processPendingBatches(): Promise<void> {
  const pending = db.prepare(`
    SELECT id FROM batches 
    WHERE status = 'pending' 
    ORDER BY uploaded_at ASC
    LIMIT ?
  `).all(parseInt(process.env.MAX_CONCURRENT_PROCESSING || '2')) as any[];

  const promises = pending.map(batch => 
    processBatch(batch.id).catch(err => {
      console.error(`Error procesando batch ${batch.id}:`, err);
    })
  );

  await Promise.all(promises);
}
