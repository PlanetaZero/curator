/**
 * Orquestador del pipeline de procesamiento
 * 
 * Coordina todas las etapas del pipeline:
 * 1. Detección
 * 2. Identificación y Enrutamiento
 * 3. Extracción
 * 4. Normalización
 * 5. Curación
 * 6. Persistencia
 */

import { BatchContext, CuratedItem } from '../core/types';
import { IStateManager } from '../core/contracts/IStateManager';
import { IIngestorContract } from '../core/contracts/IIngestorContract';
import { PipelineError } from '../core/errors/AppError';
import { getBatchWorkDir, getBatchOutputDir } from '../core/constants/paths';
import { normalizerRegistry } from '../normalizers/NormalizerRegistry';
import { CurationEngine } from '../curation/CurationEngine';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export class PipelineOrchestrator {
  private curationEngine = new CurationEngine();
  private normalizedItems: CuratedItem[] = [];
  private curatedItems: any[] = [];

  constructor(
    private stateManager: IStateManager,
    private ingestor: IIngestorContract
  ) {}

  /**
   * Ejecuta el pipeline completo para un archivo
   */
  async processFile(filePath: string): Promise<string> {
    const batchId = `batch_${uuidv4()}`;
    const startTime = Date.now();

    try {
      // Fase 1: Adquisición y registro
      await this.acquireFile(filePath, batchId);

      // Fase 2: Validación
      await this.validateInput(batchId, filePath);

      // Fase 3: Extracción
      await this.extractContent(batchId);

      // Fase 4: Normalización
      await this.normalizeContent(batchId);

      // Fase 5: Curación
      await this.curateContent(batchId);

      // Fase 6: Finalización
      await this.finalizeBatch(batchId);

      return batchId;
    } catch (error: any) {
      await this.handleError(batchId, error);
      throw error;
    }
  }

  /**
   * Fase 1: Adquisición del archivo
   */
  private async acquireFile(filePath: string, batchId: string): Promise<void> {
    const workDir = getBatchWorkDir(batchId);
    await fs.mkdir(workDir.original, { recursive: true });

    // Copiar archivo original (inmutable)
    const fileName = path.basename(filePath);
    const originalPath = path.join(workDir.original, fileName);
    await fs.copyFile(filePath, originalPath);

    // Calcular hash
    const fileContent = await fs.readFile(originalPath);
    const hash = crypto.createHash('sha256').update(fileContent).digest('hex');
    const stats = await fs.stat(originalPath);

    // Crear batch en estado
    await this.stateManager.createBatch(batchId, {
      originalName: fileName,
      inputType: this.ingestor.contract.inputType,
      sizeBytes: stats.size,
      hashSha256: hash,
      detectedAt: new Date().toISOString(),
      ingestorUsed: `${this.ingestor.contract.name}@${this.ingestor.contract.version}`,
    });

    // Actualizar source_path en el estado
    const state = await this.stateManager.getBatch(batchId);
    state.input.source_path = filePath;
    await this.stateManager.updateBatch(batchId, 'validated', {
      reason: 'File acquired and validated',
      ingestor: this.ingestor.contract.name,
    });
  }

  /**
   * Fase 2: Validación del input
   */
  private async validateInput(batchId: string, filePath: string): Promise<void> {
    const isValid = await this.ingestor.validate({
      path: filePath,
      name: path.basename(filePath),
      size: (await fs.stat(filePath)).size,
      extension: path.extname(filePath),
    });

    if (!isValid) {
      throw new PipelineError(
        'Input validation failed',
        'validation',
        batchId
      );
    }
  }

  /**
   * Fase 3: Extracción del contenido
   */
  private async extractContent(batchId: string): Promise<void> {
    const state = await this.stateManager.getBatch(batchId);
    const workDir = getBatchWorkDir(batchId);

    await this.stateManager.updateBatch(batchId, 'extracting', {
      startedAt: new Date().toISOString(),
    });

    const extractStart = Date.now();
    const originalPath = path.join(workDir.original, state.input.original_name);

    const batchContext: BatchContext = {
      batchId,
      inputPath: originalPath,
      workDir: workDir.base,
      originalDir: workDir.original,
      extractedDir: workDir.extracted,
      normalizedDir: workDir.normalized,
      curatedDir: workDir.curated,
    };

    const result = await this.ingestor.extract(batchContext);
    const extractDuration = Date.now() - extractStart;

    await this.stateManager.updateBatch(batchId, 'extracted', {
      completedAt: new Date().toISOString(),
      filesExtracted: result.filesExtracted,
      durationMs: extractDuration,
    });
  }

  /**
   * Fase 4: Normalización del contenido
   */
  private async normalizeContent(batchId: string): Promise<void> {
    await this.stateManager.updateBatch(batchId, 'normalizing', {
      startedAt: new Date().toISOString(),
    });

    const normalizeStart = Date.now();
    const extractedDir = getBatchWorkDir(batchId).extracted;
    const normalizedDir = getBatchWorkDir(batchId).normalized;
    
    await fs.mkdir(normalizedDir, { recursive: true });
    
    this.normalizedItems = [];
    
    // Obtener todos los archivos extraídos
    const files = await this.getAllFiles(extractedDir);
    
    for (const filePath of files) {
      const relativePath = path.relative(extractedDir, filePath);
      const contentType = this.detectContentType(filePath);
      
      // Encontrar normalizador apropiado
      const normalizer = await normalizerRegistry.findNormalizer(contentType, filePath);
      
      if (normalizer) {
        try {
          const items = await normalizer.normalize(filePath, `${batchId}:${relativePath}`);
          this.normalizedItems.push(...items);
          
          // Guardar items normalizados
          for (const item of items) {
            const itemPath = path.join(normalizedDir, `${item.id}.json`);
            await fs.writeFile(itemPath, JSON.stringify(item, null, 2));
          }
        } catch (error: any) {
          console.warn(`Failed to normalize ${filePath}:`, error.message);
        }
      }
    }

    const normalizeDuration = Date.now() - normalizeStart;

    await this.stateManager.updateBatch(batchId, 'normalized', {
      completedAt: new Date().toISOString(),
      itemsCount: this.normalizedItems.length,
      durationMs: normalizeDuration,
    });
  }

  /**
   * Obtiene todos los archivos de un directorio recursivamente
   */
  private async getAllFiles(dir: string): Promise<string[]> {
    const files: string[] = [];
    
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          const subFiles = await this.getAllFiles(fullPath);
          files.push(...subFiles);
        } else {
          files.push(fullPath);
        }
      }
    } catch {
      // Ignorar errores
    }
    
    return files;
  }

  /**
   * Detecta el tipo de contenido de un archivo
   */
  private detectContentType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    
    const typeMap: Record<string, string> = {
      '.json': 'application/json',
      '.txt': 'text/plain',
      '.log': 'text/plain',
      '.md': 'text/markdown',
      '.text': 'text/plain',
    };
    
    return typeMap[ext] || 'application/octet-stream';
  }

  /**
   * Fase 5: Curación del contenido
   */
  private async curateContent(batchId: string): Promise<void> {
    await this.stateManager.updateBatch(batchId, 'curating', {
      startedAt: new Date().toISOString(),
    });

    const curateStart = Date.now();
    const curatedDir = getBatchWorkDir(batchId).curated;
    
    await fs.mkdir(curatedDir, { recursive: true });
    
    // Curar items normalizados
    this.curatedItems = await this.curationEngine.curate(this.normalizedItems, {
      minConfidence: 0.3,
      extractDecisions: true,
      extractMistakes: true,
      extractOpenLoops: true,
      extractPatterns: true,
    });
    
    // Guardar items curados
    for (const item of this.curatedItems) {
      const itemPath = path.join(curatedDir, `${item.id}.json`);
      await fs.writeFile(itemPath, JSON.stringify(item, null, 2));
    }

    const curateDuration = Date.now() - curateStart;

    const state = await this.stateManager.getBatch(batchId);
    await this.stateManager.updateBatch(batchId, 'completed', {
      completedAt: new Date().toISOString(),
      itemsCount: this.curatedItems.length,
      outputPath: getBatchOutputDir(batchId).base,
    });
  }

  /**
   * Fase 6: Finalización
   */
  private async finalizeBatch(batchId: string): Promise<void> {
    const outputDir = getBatchOutputDir(batchId);
    const workDir = getBatchWorkDir(batchId);

    // Crear estructura de output
    await fs.mkdir(outputDir.items, { recursive: true });

    // Crear manifest con items curados
    const state = await this.stateManager.getBatch(batchId);
    const manifest = {
      batch_id: batchId,
      created_at: state.timestamps.created,
      completed_at: new Date().toISOString(),
      items_count: this.curatedItems.length,
      normalized_items_count: this.normalizedItems.length,
      items: this.curatedItems.map(item => ({
        id: item.id,
        type: item.type,
        content: item.content.substring(0, 100) + (item.content.length > 100 ? '...' : ''),
        confidence: item.confidence,
        tags: item.tags,
      })),
    };
    
    // Copiar items curados a output
    for (const item of this.curatedItems) {
      const itemPath = path.join(outputDir.items, `${item.id}.json`);
      await fs.writeFile(itemPath, JSON.stringify(item, null, 2));
    }

    await fs.writeFile(
      outputDir.manifest,
      JSON.stringify(manifest, null, 2)
    );

    // Crear summary
    const summary = {
      batch_id: batchId,
      status: 'completed',
      input: state.input,
      processing: state.processing,
      output: {
        ...state.output,
        available_at: new Date().toISOString(),
      },
    };

    await fs.writeFile(
      outputDir.summary,
      JSON.stringify(summary, null, 2)
    );
  }

  /**
   * Maneja errores durante el procesamiento
   */
  private async handleError(batchId: string, error: Error): Promise<void> {
    try {
      await this.stateManager.updateBatch(batchId, 'failed', {
        error: error.message,
        stage: 'unknown',
        timestamp: new Date().toISOString(),
      });
    } catch (stateError) {
      // Si falla el guardado de estado, al menos loguear
      console.error(`Failed to update state for batch ${batchId}:`, stateError);
    }
  }
}
