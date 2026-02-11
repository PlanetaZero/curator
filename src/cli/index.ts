/**
 * Punto de entrada principal de la aplicación
 * 
 * CLI que inicia el sistema de monitoreo y procesamiento.
 */

import { FileSystemMonitor } from '../pipeline/monitors/FileSystemMonitor';
import { StateManager } from '../state/StateManager';
import { IngestorRegistry } from '../ingestors/registry/IngestorRegistry';
import { ZipIngestor } from '../ingestors/zip/ZipIngestor';
import { PipelineOrchestrator } from '../pipeline/PipelineOrchestrator';
import { CONFIG } from '../core/constants/config';
import { PATHS } from '../core/constants/paths';
import fs from 'fs/promises';
import path from 'path';

/**
 * Inicializa el sistema
 */
async function initialize(): Promise<void> {
  console.log(`🚀 ${CONFIG.app.name} v${CONFIG.app.version}`);
  console.log(`📁 Base directory: ${PATHS.work.base}`);
  console.log(`👀 Watching: ${PATHS.inbox.pending}`);

  // Crear directorios necesarios
  const dirs = [
    PATHS.inbox.pending,
    PATHS.inbox.processing,
    PATHS.work.batches,
    PATHS.work.temp,
    PATHS.state.batches,
    PATHS.state.system,
    PATHS.state.metrics,
    PATHS.output.curated,
    PATHS.output.errors,
  ];

  for (const dir of dirs) {
    try {
      await fs.mkdir(dir, { recursive: true });
    } catch (error: any) {
      if (error.code !== 'EEXIST') {
        console.error(`Failed to create directory ${dir}:`, error);
        process.exit(1);
      }
    }
  }

  console.log('✅ Directories initialized');
}

/**
 * Registra todos los ingestores disponibles
 */
function registerIngestors(registry: IngestorRegistry): void {
  // Registrar ingestor ZIP
  const zipIngestor = new ZipIngestor();
  registry.register(zipIngestor);

  console.log(`✅ Registered ingestors: ${registry.listAll().length}`);
  registry.listAll().forEach(ingestor => {
    console.log(`   - ${ingestor.contract.name} (${ingestor.contract.inputType})`);
  });
}

/**
 * Procesa un archivo detectado
 */
async function processDetectedFile(
  filePath: string,
  registry: IngestorRegistry,
  stateManager: StateManager
): Promise<void> {
  try {
    console.log(`\n📦 Processing: ${filePath}`);

    // Detectar ingestor apropiado
    const stats = await fs.stat(filePath);
    const inputDescriptor = {
      path: filePath,
      name: path.basename(filePath),
      size: stats.size,
      extension: path.extname(filePath),
    };

    const ingestor = await registry.findBestIngestor(inputDescriptor);
    if (!ingestor) {
      console.error(`❌ No ingestor found for ${filePath}`);
      return;
    }

    console.log(`   Using: ${ingestor.contract.name}`);

    // Crear orquestador y procesar
    const orchestrator = new PipelineOrchestrator(stateManager, ingestor);
    const batchId = await orchestrator.processFile(filePath);

    console.log(`✅ Batch completed: ${batchId}`);
  } catch (error: any) {
    console.error(`❌ Error processing ${filePath}:`, error.message);
  }
}

/**
 * Función principal
 */
async function main(): Promise<void> {
  try {
    // Inicializar sistema
    await initialize();

    // Crear componentes
    const stateManager = new StateManager();
    const registry = new IngestorRegistry();

    // Registrar ingestores
    registerIngestors(registry);

    // Crear monitor
    const monitor = new FileSystemMonitor();
    monitor.onFileDetected(async (filePath) => {
      await processDetectedFile(filePath, registry, stateManager);
    });

    // Iniciar monitoreo
    await monitor.start();

    // Health check periódico
    setInterval(async () => {
      try {
        const health = await stateManager.getSystemHealth();
        console.log(`\n💚 System health: ${health.status} (${health.activeBatches} batches, ${health.processingBatches} processing)`);
      } catch (error) {
        console.error('Health check error:', error);
      }
    }, CONFIG.monitoring.healthCheckIntervalMs);

    // Manejar señales de terminación
    process.on('SIGINT', async () => {
      console.log('\n🛑 Shutting down...');
      await monitor.stop();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      console.log('\n🛑 Shutting down...');
      await monitor.stop();
      process.exit(0);
    });

    console.log('\n✨ System ready. Waiting for files...\n');
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

// Ejecutar
main().catch(console.error);
