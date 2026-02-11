/**
 * Constantes de rutas del sistema
 * 
 * Define la estructura de directorios según la especificación.
 * Todas las rutas son configurables vía variables de entorno.
 */

import path from 'path';

/**
 * Directorio base del sistema OpenClaw
 * Por defecto: /opt/openclaw
 * Configurable: OPENCLAW_BASE_DIR
 */
export const OPENCLAW_BASE_DIR = process.env.OPENCLAW_BASE_DIR || '/opt/openclaw';

/**
 * Rutas del sistema de archivos
 */
export const PATHS = {
  // Contratos (solo lectura para la app)
  contracts: path.join(OPENCLAW_BASE_DIR, 'contracts'),
  stateSchema: path.join(OPENCLAW_BASE_DIR, 'contracts', 'state-schema.json'),
  ingestorsContracts: path.join(OPENCLAW_BASE_DIR, 'contracts', 'ingestors'),

  // Entrada (controlado por OpenClaw)
  inbox: {
    pending: path.join(OPENCLAW_BASE_DIR, 'inbox', 'pending'),
    processing: path.join(OPENCLAW_BASE_DIR, 'inbox', 'processing'),
  },

  // Procesamiento (controlado por la app)
  work: {
    base: path.join(OPENCLAW_BASE_DIR, 'work'),
    batches: path.join(OPENCLAW_BASE_DIR, 'work', 'batches'),
    temp: path.join(OPENCLAW_BASE_DIR, 'work', 'temp'),
  },

  // Estado (escrito por la app, observable)
  state: {
    base: path.join(OPENCLAW_BASE_DIR, 'state'),
    batches: path.join(OPENCLAW_BASE_DIR, 'state', 'batches'),
    system: path.join(OPENCLAW_BASE_DIR, 'state', 'system'),
    metrics: path.join(OPENCLAW_BASE_DIR, 'state', 'metrics'),
  },

  // Resultados (consumido por OpenClaw)
  output: {
    base: path.join(OPENCLAW_BASE_DIR, 'output'),
    curated: path.join(OPENCLAW_BASE_DIR, 'output', 'curated'),
    errors: path.join(OPENCLAW_BASE_DIR, 'output', 'errors'),
  },

  // Histórico (solo OpenClaw mueve aquí)
  archive: path.join(OPENCLAW_BASE_DIR, 'archive'),
} as const;

/**
 * Obtiene la ruta de trabajo para un batch específico
 */
export function getBatchWorkDir(batchId: string): {
  base: string;
  original: string;
  extracted: string;
  normalized: string;
  curated: string;
} {
  const base = path.join(PATHS.work.batches, batchId);
  return {
    base,
    original: path.join(base, 'original'),
    extracted: path.join(base, 'extracted'),
    normalized: path.join(base, 'normalized'),
    curated: path.join(base, 'curated'),
  };
}

/**
 * Obtiene la ruta de output para un batch específico
 */
export function getBatchOutputDir(batchId: string): {
  base: string;
  items: string;
  summary: string;
  manifest: string;
} {
  const base = path.join(PATHS.output.curated, batchId);
  return {
    base,
    items: path.join(base, 'items'),
    summary: path.join(base, 'summary.json'),
    manifest: path.join(base, 'manifest.json'),
  };
}

/**
 * Obtiene la ruta del archivo de estado de un batch
 */
export function getBatchStatePath(batchId: string): string {
  return path.join(PATHS.state.batches, `${batchId}.json`);
}
