/**
 * Configuración global del sistema
 */

import os from 'os';

export const CONFIG = {
  app: {
    name: 'curator',
    version: process.env.npm_package_version || '1.0.0',
    hostname: process.env.HOSTNAME || os.hostname(),
  },
  
  processing: {
    maxConcurrentBatches: parseInt(process.env.MAX_CONCURRENT_BATCHES || '2'),
    batchTimeoutMs: parseInt(process.env.BATCH_TIMEOUT_MS || '3600000'), // 1 hora
    tempCleanupIntervalMs: parseInt(process.env.TEMP_CLEANUP_INTERVAL_MS || '300000'), // 5 min
  },

  monitoring: {
    fileWatchDebounceMs: parseInt(process.env.FILE_WATCH_DEBOUNCE_MS || '1000'),
    healthCheckIntervalMs: parseInt(process.env.HEALTH_CHECK_INTERVAL_MS || '30000'),
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },
} as const;
