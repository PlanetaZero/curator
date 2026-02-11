/**
 * Esquema de base de datos SQLite
 * 
 * Usamos SQLite para persistencia local ligera.
 * Solo almacenamos metadatos y referencias.
 * Los archivos históricos se guardan en filesystem.
 */

export const createTables = (db: any) => {
  // Tabla de batches (lotes de procesamiento)
  db.exec(`
    CREATE TABLE IF NOT EXISTS batches (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'processing', 'curated', 'indexed', 'error')),
      uploaded_at TEXT NOT NULL,
      processed_at TEXT,
      curated_at TEXT,
      indexed_at TEXT,
      error TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabla de conversaciones (referencias al archivo histórico)
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      batch_id TEXT NOT NULL,
      title TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      file_path TEXT NOT NULL,
      message_count INTEGER DEFAULT 0,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
    )
  `);

  // Tabla de items curados (antes de indexar en Qdrant)
  db.exec(`
    CREATE TABLE IF NOT EXISTS curated_items (
      id TEXT PRIMARY KEY,
      batch_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('decision', 'mistake', 'lesson', 'open_loop', 'pattern', 'fact')),
      content TEXT NOT NULL,
      source_message_ids TEXT NOT NULL,
      turn_index INTEGER,
      tags TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'deprecated')),
      confidence REAL NOT NULL DEFAULT 0.5 CHECK(confidence >= 0 AND confidence <= 1),
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )
  `);

  // Índices para búsquedas rápidas
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_batches_status ON batches(status);
    CREATE INDEX IF NOT EXISTS idx_conversations_batch ON conversations(batch_id);
    CREATE INDEX IF NOT EXISTS idx_curated_items_batch ON curated_items(batch_id);
    CREATE INDEX IF NOT EXISTS idx_curated_items_type ON curated_items(type);
    CREATE INDEX IF NOT EXISTS idx_curated_items_status ON curated_items(status);
  `);
};
