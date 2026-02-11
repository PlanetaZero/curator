/**
 * Cliente para Qdrant - Base de datos vectorial
 * 
 * Gestiona las colecciones y la inserción de memoria estructurada
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { CuratedItem } from '../../shared/types';

const QDRANT_URL = process.env.QDRANT_URL || 'http://localhost:6333';
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;

export const qdrantClient = new QdrantClient({
  url: QDRANT_URL,
  apiKey: QDRANT_API_KEY,
});

/**
 * Nombres de las colecciones en Qdrant
 */
export const COLLECTIONS = {
  ARCHIVE_CHATS: 'archive_chats',
  DECISIONS_ACTIVE: 'decisions_active',
  REFLECTIONS_MISTAKES: 'reflections_mistakes',
  OPEN_LOOPS: 'open_loops',
  PATTERNS: 'patterns',
} as const;

/**
 * Inicializa las colecciones necesarias en Qdrant
 * 
 * Si Qdrant no está disponible, solo muestra un warning pero no falla
 */
export async function initializeCollections(): Promise<void> {
  const collections = [
    COLLECTIONS.ARCHIVE_CHATS,
    COLLECTIONS.DECISIONS_ACTIVE,
    COLLECTIONS.REFLECTIONS_MISTAKES,
    COLLECTIONS.OPEN_LOOPS,
    COLLECTIONS.PATTERNS,
  ];

  try {
    // Verificar conectividad con Qdrant
    await qdrantClient.getCollections();
  } catch (error: any) {
    console.warn('⚠️  Qdrant no está disponible:', error.message);
    console.warn('   La aplicación continuará sin indexación vectorial.');
    return; // Salir silenciosamente si Qdrant no está disponible
  }

  for (const collectionName of collections) {
    try {
      const exists = await qdrantClient.collectionExists(collectionName);
      
      if (!exists) {
        await qdrantClient.createCollection(collectionName, {
          vectors: {
            size: 384, // Tamaño por defecto (puede ajustarse según el modelo de embeddings)
            distance: 'Cosine',
          },
        });
        console.log(`✅ Colección creada: ${collectionName}`);
      }
    } catch (error: any) {
      console.error(`❌ Error inicializando colección ${collectionName}:`, error.message);
      // Continuar con las demás colecciones
    }
  }
}

/**
 * Inserta un item curado en la colección correspondiente
 * 
 * NOTA: Este método requiere embeddings. Por ahora inserta sin vector.
 * En producción, deberías generar embeddings usando un modelo local ligero.
 * 
 * Si Qdrant no está disponible, retorna sin error (la app continúa funcionando)
 */
export async function insertCuratedItem(
  item: CuratedItem,
  embedding?: number[]
): Promise<string | null> {
  const collectionName = getCollectionForItem(item);

  const payload = {
    id: item.id,
    vector: embedding || new Array(384).fill(0), // Vector dummy si no hay embedding
    payload: {
      content: item.content,
      type: item.type,
      source: item.source,
      tags: item.tags,
      status: item.status,
      confidence: item.confidence,
      createdAt: item.createdAt,
      metadata: item.metadata || {},
    },
  };

  try {
    await qdrantClient.upsert(collectionName, {
      wait: true,
      points: [payload],
    });

    return item.id;
  } catch (error: any) {
    // Si Qdrant no está disponible, solo loguear y continuar
    console.warn(`⚠️  No se pudo indexar item ${item.id} en ${collectionName}:`, error.message);
    return null; // Retornar null en lugar de lanzar error
  }
}

/**
 * Obtiene la colección correspondiente para un tipo de item
 */
function getCollectionForItem(item: CuratedItem): string {
  switch (item.type) {
    case 'decision':
      return COLLECTIONS.DECISIONS_ACTIVE;
    case 'mistake':
    case 'lesson':
      return COLLECTIONS.REFLECTIONS_MISTAKES;
    case 'open_loop':
      return COLLECTIONS.OPEN_LOOPS;
    case 'pattern':
      return COLLECTIONS.PATTERNS;
    default:
      return COLLECTIONS.ARCHIVE_CHATS;
  }
}

/**
 * Marca un item como deprecated (no lo borra)
 */
export async function deprecateItem(
  collectionName: string,
  itemId: string
): Promise<void> {
  try {
    await qdrantClient.setPayload(collectionName, {
      wait: true,
      payload: {
        status: 'deprecated',
      },
      points: [itemId],
    });
  } catch (error) {
    console.error(`Error deprecando item ${itemId}:`, error);
    throw error;
  }
}

/**
 * Busca items similares en una colección
 */
export async function searchSimilar(
  collectionName: string,
  queryVector: number[],
  limit: number = 10
): Promise<any[]> {
  try {
    const results = await qdrantClient.search(collectionName, {
      vector: queryVector,
      limit,
      filter: {
        must: [
          {
            key: 'status',
            match: {
              value: 'active',
            },
          },
        ],
      },
    });

    return results;
  } catch (error) {
    console.error(`Error buscando en ${collectionName}:`, error);
    throw error;
  }
}
