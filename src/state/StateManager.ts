/**
 * Implementación del StateManager
 * 
 * Gestiona el estado del sistema en archivos JSON observables.
 */

import { IStateManager } from '../core/contracts/IStateManager';
import { BatchState, BatchStatus, BatchMetadata, StatusData } from '../core/types';
import { StateError, FileSystemError } from '../core/errors/AppError';
import { PATHS, getBatchStatePath } from '../core/constants/paths';
import { CONFIG } from '../core/constants/config';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

export class StateManager implements IStateManager {
  /**
   * Crea un nuevo batch y registra su estado inicial
   */
  async createBatch(batchId: string, metadata: BatchMetadata): Promise<void> {
    const statePath = getBatchStatePath(batchId);

    // Verificar que no existe ya
    try {
      await fs.access(statePath);
      throw new StateError(`Batch ${batchId} already exists`, batchId);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    // Crear estado inicial
    const initialState: BatchState = {
      batch_id: batchId,
      system: {
        app_version: CONFIG.app.version,
        hostname: CONFIG.app.hostname,
        started_at: new Date().toISOString(),
      },
      input: {
        type: metadata.inputType,
        source_path: '', // Se actualizará después
        original_name: metadata.originalName,
        size_bytes: metadata.sizeBytes,
        hash_sha256: metadata.hashSha256,
        detected_at: metadata.detectedAt,
      },
      processing: {
        ingestor_used: metadata.ingestorUsed,
        stages: [],
        current_stage: undefined,
        progress_percentage: 0,
      },
      output: {
        items_count: 0,
        output_path: undefined,
        available_at: undefined,
      },
      errors: [],
      timestamps: {
        created: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      },
      status: 'received',
      status_history: [
        {
          status: 'received',
          at: new Date().toISOString(),
          reason: 'Batch created',
        },
      ],
    };

    await this.writeState(batchId, initialState);
  }

  /**
   * Actualiza el estado de un batch
   */
  async updateBatch<T extends BatchStatus>(
    batchId: string,
    status: T,
    data: StatusData[T]
  ): Promise<void> {
    const currentState = await this.getBatch(batchId);

    // Crear nuevo estado (inmutable)
    const updatedState: BatchState = {
      ...currentState,
      status,
      timestamps: {
        ...currentState.timestamps,
        last_updated: new Date().toISOString(),
      },
      status_history: [
        ...currentState.status_history,
        {
          status,
          at: new Date().toISOString(),
          reason: this.getReasonFromData(data),
        },
      ],
    };

    // Actualizar campos específicos según el estado
    this.updateStateFields(updatedState, status, data);

    await this.writeState(batchId, updatedState);
  }

  /**
   * Obtiene el estado actual de un batch
   */
  async getBatch(batchId: string): Promise<BatchState> {
    const statePath = getBatchStatePath(batchId);

    try {
      const content = await fs.readFile(statePath, 'utf-8');
      return JSON.parse(content);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new StateError(`Batch ${batchId} not found`, batchId);
      }
      throw new FileSystemError(
        `Failed to read batch state: ${error.message}`,
        statePath
      );
    }
  }

  /**
   * Lista todos los batches con un estado específico
   */
  async listBatches(status?: BatchStatus): Promise<string[]> {
    try {
      const files = await fs.readdir(PATHS.state.batches);
      const batchIds: string[] = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          const batchId = file.replace(/\.json$/, '');
          try {
            const state = await this.getBatch(batchId);
            if (!status || state.status === status) {
              batchIds.push(batchId);
            }
          } catch {
            // Ignorar archivos corruptos
          }
        }
      }

      return batchIds;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // Directorio no existe aún, retornar vacío
        return [];
      }
      throw new FileSystemError(
        `Failed to list batches: ${error.message}`,
        PATHS.state.batches
      );
    }
  }

  /**
   * Obtiene el estado de salud del sistema
   */
  async getSystemHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    activeBatches: number;
    processingBatches: number;
    errorBatches: number;
    lastUpdate: string;
  }> {
    const allBatches = await this.listBatches();
    
    let processingBatches = 0;
    let errorBatches = 0;

    for (const batchId of allBatches) {
      try {
        const state = await this.getBatch(batchId);
        if (state.status === 'failed') {
          errorBatches++;
        } else if (['extracting', 'normalizing', 'curating'].includes(state.status)) {
          processingBatches++;
        }
      } catch {
        // Ignorar errores al leer batches individuales
      }
    }

    const activeBatches = allBatches.length;
    let systemStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    if (errorBatches > activeBatches * 0.5) {
      systemStatus = 'unhealthy';
    } else if (errorBatches > 0 || processingBatches > CONFIG.processing.maxConcurrentBatches) {
      systemStatus = 'degraded';
    }

    // Guardar estado de salud
    const healthPath = path.join(PATHS.state.system, 'health.json');
    const health = {
      status: systemStatus,
      activeBatches,
      processingBatches,
      errorBatches,
      lastUpdate: new Date().toISOString(),
    };

    await fs.mkdir(PATHS.state.system, { recursive: true });
    await fs.writeFile(healthPath, JSON.stringify(health, null, 2));

    return health;
  }

  /**
   * Escribe el estado a disco
   */
  private async writeState(batchId: string, state: BatchState): Promise<void> {
    const statePath = getBatchStatePath(batchId);

    try {
      // Asegurar que el directorio existe
      await fs.mkdir(path.dirname(statePath), { recursive: true });

      // Escribir estado
      await fs.writeFile(statePath, JSON.stringify(state, null, 2), 'utf-8');
    } catch (error: any) {
      throw new FileSystemError(
        `Failed to write batch state: ${error.message}`,
        statePath
      );
    }
  }

  /**
   * Actualiza campos específicos del estado según el nuevo status
   */
  private updateStateFields<T extends BatchStatus>(
    state: BatchState,
    status: T,
    data: StatusData[T]
  ): void {
    switch (status) {
      case 'validated':
        state.processing.ingestor_used = (data as StatusData['validated']).ingestor;
        break;
      case 'extracted':
        const extractedData = data as StatusData['extracted'];
        state.processing.stages.push({
          name: 'extraction',
          status: 'completed',
          started_at: state.status_history[state.status_history.length - 2]?.at,
          completed_at: extractedData.completedAt,
          duration_ms: extractedData.durationMs,
          metrics: {
            files_extracted: extractedData.filesExtracted,
          },
        });
        break;
      case 'normalized':
        const normalizedData = data as StatusData['normalized'];
        state.processing.stages.push({
          name: 'normalization',
          status: 'completed',
          started_at: state.status_history[state.status_history.length - 2]?.at,
          completed_at: normalizedData.completedAt,
          duration_ms: normalizedData.durationMs,
          metrics: {
            items_count: normalizedData.itemsCount,
          },
        });
        state.output.items_count = normalizedData.itemsCount;
        break;
      case 'completed':
        const completedData = data as StatusData['completed'];
        state.output.items_count = completedData.itemsCount;
        state.output.output_path = completedData.outputPath;
        state.output.available_at = completedData.completedAt;
        break;
      case 'failed':
        const failedData = data as StatusData['failed'];
        state.errors.push(failedData.error);
        break;
    }

    // Actualizar etapa actual y progreso
    const stageMap: Record<BatchStatus, string | undefined> = {
      received: undefined,
      validated: undefined,
      extracting: 'extraction',
      extracted: undefined,
      normalizing: 'normalization',
      normalized: undefined,
      curating: 'curation',
      completed: undefined,
      failed: undefined,
    };

    state.processing.current_stage = stageMap[status];
    
    // Calcular progreso aproximado
    const progressMap: Record<BatchStatus, number> = {
      received: 0,
      validated: 10,
      extracting: 30,
      extracted: 40,
      normalizing: 60,
      normalized: 80,
      curating: 90,
      completed: 100,
      failed: 0,
    };
    state.processing.progress_percentage = progressMap[status];
  }

  /**
   * Extrae la razón del cambio de estado desde los datos
   */
  private getReasonFromData<T extends BatchStatus>(data: StatusData[T]): string {
    if ('reason' in data) {
      return (data as any).reason;
    }
    return `Status changed to ${(data as any).stage || 'unknown'}`;
  }
}
