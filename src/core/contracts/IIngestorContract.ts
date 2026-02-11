/**
 * Contrato fundamental para todos los ingestores
 * 
 * Este contrato define la interfaz que TODOS los ingestores deben implementar.
 * Es el núcleo del sistema pluggable de ingestores.
 */

import { z } from 'zod';
import { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../types';

/**
 * Schema de validación para el contrato del ingestor
 */
export const IngestorContractSchema = z.object({
  inputType: z.string().describe('Tipo MIME o identificador único del tipo de entrada'),
  version: z.string().describe('Versión semántica del ingestor (ej: "1.0.0")'),
  validationSchema: z.any().describe('JSON Schema para validar el input'),
  name: z.string().describe('Nombre descriptivo del ingestor'),
  description: z.string().optional().describe('Descripción del ingestor'),
});

export type IngestorContractMetadata = z.infer<typeof IngestorContractSchema>;

/**
 * Contrato que todos los ingestores deben implementar
 * 
 * Principios:
 * - Inmutabilidad: No modifica el input original
 * - Idempotencia: Múltiples llamadas con mismo input producen mismo resultado
 * - Trazabilidad: Todo es rastreable mediante BatchContext
 */
export interface IIngestorContract {
  /**
   * Metadatos del contrato (inmutables)
   */
  readonly contract: IngestorContractMetadata;

  /**
   * Detecta si este ingestor puede procesar el input dado
   * 
   * @param input - Descriptor del input a detectar
   * @returns Resultado de detección con nivel de confianza
   */
  detect(input: InputDescriptor): Promise<DetectionResult>;

  /**
   * Extrae y estructura el contenido del input
   * 
   * @param batch - Contexto del batch en procesamiento
   * @returns Resultado de extracción con estructura normalizada
   */
  extract(batch: BatchContext): Promise<ExtractionResult>;

  /**
   * Valida que el input cumple con el contrato del ingestor
   * 
   * @param input - Descriptor del input a validar
   * @returns true si es válido, false en caso contrario
   */
  validate(input: InputDescriptor): Promise<boolean>;
}
