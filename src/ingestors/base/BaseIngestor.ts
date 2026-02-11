/**
 * Clase base abstracta para ingestores
 * 
 * Proporciona funcionalidad común y helpers para implementar ingestores.
 */

import { IIngestorContract, IngestorContractMetadata } from '../../core/contracts/IIngestorContract';
import { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../../core/types';
import { IngestorError } from '../../core/errors/AppError';
import fs from 'fs/promises';
import path from 'path';

/**
 * Clase base para todos los ingestores
 * 
 * Proporciona:
 * - Helpers comunes para detección
 * - Manejo de errores consistente
 * - Utilidades de sistema de archivos
 */
export abstract class BaseIngestor implements IIngestorContract {
  abstract readonly contract: IngestorContractMetadata;

  /**
   * Detecta si este ingestor puede procesar el input
   * 
   * Implementación base que puede ser sobrescrita.
   */
  async detect(input: InputDescriptor): Promise<DetectionResult> {
    // Verificación básica por extensión
    if (this.contract.inputType.includes('/')) {
      // Es un tipo MIME
      if (input.mimeType && input.mimeType === this.contract.inputType) {
        return {
          canProcess: true,
          confidence: 0.9,
          reason: `MIME type matches: ${this.contract.inputType}`,
          detectedType: this.contract.inputType,
        };
      }
    }

    // Verificación por extensión
    if (input.extension) {
      const expectedExtensions = this.getExpectedExtensions();
      if (expectedExtensions.includes(input.extension.toLowerCase())) {
        return {
          canProcess: true,
          confidence: 0.7,
          reason: `Extension matches: ${input.extension}`,
          detectedType: this.contract.inputType,
        };
      }
    }

    return {
      canProcess: false,
      confidence: 0,
      reason: 'No match found',
    };
  }

  /**
   * Extrae el contenido del input
   * 
   * Debe ser implementado por cada ingestor específico.
   */
  abstract extract(batch: BatchContext): Promise<ExtractionResult>;

  /**
   * Valida el input contra el contrato
   */
  async validate(input: InputDescriptor): Promise<boolean> {
    try {
      // Verificar que el archivo existe
      await fs.access(input.path);
      
      // Verificar tamaño mínimo (opcional, puede sobrescribirse)
      if (input.size === 0) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Obtiene las extensiones esperadas para este ingestor
   * 
   * Puede ser sobrescrito por implementaciones específicas.
   */
  protected getExpectedExtensions(): string[] {
    return [];
  }

  /**
   * Helper para leer magic bytes de un archivo
   */
  protected async readMagicBytes(filePath: string, bytes: number = 512): Promise<string> {
    const buffer = Buffer.alloc(bytes);
    const fd = await fs.open(filePath, 'r');
    try {
      await fd.read(buffer, 0, bytes, 0);
      return buffer.toString('hex');
    } finally {
      await fd.close();
    }
  }

  /**
   * Helper para crear directorio si no existe
   */
  protected async ensureDir(dirPath: string): Promise<void> {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error: any) {
      if (error.code !== 'EEXIST') {
        throw new IngestorError(
          `Failed to create directory: ${dirPath}`,
          this.contract.name,
          { error: error.message }
        );
      }
    }
  }

  /**
   * Helper para copiar archivo preservando metadatos
   */
  protected async copyFile(src: string, dest: string): Promise<void> {
    await this.ensureDir(path.dirname(dest));
    await fs.copyFile(src, dest);
  }
}
