/**
 * Contrato para normalizadores
 * 
 * Los normalizadores transforman contenido extraído a un modelo común (CuratedItem)
 */

import { CuratedItem } from '../core/types';
import fs from 'fs/promises';
import path from 'path';

/**
 * Contrato que todos los normalizadores deben implementar
 */
export interface INormalizer {
  /**
   * Verifica si este normalizador puede procesar un tipo de contenido
   */
  canNormalize(contentType: string, filePath: string): Promise<boolean>;

  /**
   * Normaliza el contenido de un archivo
   * 
   * @param filePath - Ruta al archivo a normalizar
   * @param sourceId - ID de origen (para trazabilidad)
   * @returns Array de items normalizados
   */
  normalize(filePath: string, sourceId: string): Promise<CuratedItem[]>;
}

/**
 * Resultado de normalización
 */
export interface NormalizationResult {
  success: boolean;
  items: CuratedItem[];
  errors?: string[];
}
