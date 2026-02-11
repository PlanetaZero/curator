/**
 * Contrato para gestión de estado observable
 * 
 * El StateManager es responsable de mantener el estado del sistema
 * en archivos JSON que pueden ser leídos externamente por OpenClaw
 * o cualquier otro sistema de observación.
 */

import { BatchState, BatchStatus, BatchMetadata, StatusData } from '../types';

/**
 * Contrato para gestión de estado
 * 
 * Principios:
 * - Inmutabilidad: El estado solo se añade, nunca se modifica
 * - Observabilidad: Todo el estado es visible en archivos JSON
 * - Trazabilidad: Historial completo de cambios de estado
 */
export interface IStateManager {
  /**
   * Crea un nuevo batch y registra su estado inicial
   * 
   * @param batchId - UUID único del batch
   * @param metadata - Metadatos iniciales del batch
   */
  createBatch(batchId: string, metadata: BatchMetadata): Promise<void>;

  /**
   * Actualiza el estado de un batch
   * 
   * El estado se actualiza de forma inmutable: se añade una nueva entrada
   * al historial en lugar de modificar la existente.
   * 
   * @param batchId - UUID del batch
   * @param status - Nuevo estado
   * @param data - Datos asociados al cambio de estado
   */
  updateBatch<T extends BatchStatus>(
    batchId: string,
    status: T,
    data: StatusData[T]
  ): Promise<void>;

  /**
   * Obtiene el estado actual de un batch
   * 
   * @param batchId - UUID del batch
   * @returns Estado completo del batch
   */
  getBatch(batchId: string): Promise<BatchState>;

  /**
   * Lista todos los batches con un estado específico
   * 
   * @param status - Estado a filtrar (opcional)
   * @returns Lista de IDs de batches
   */
  listBatches(status?: BatchStatus): Promise<string[]>;

  /**
   * Obtiene el estado de salud del sistema
   * 
   * @returns Estado de salud actualizado
   */
  getSystemHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    activeBatches: number;
    processingBatches: number;
    errorBatches: number;
    lastUpdate: string;
  }>;
}
