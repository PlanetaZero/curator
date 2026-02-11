/**
 * Ingestor para archivos ZIP
 * 
 * Implementa el contrato IIngestorContract para procesar archivos ZIP,
 * especialmente exports de ChatGPT pero extensible a cualquier ZIP.
 */

import { BaseIngestor } from '../base/BaseIngestor';
import { IIngestorContract, IngestorContractMetadata } from '../../core/contracts/IIngestorContract';
import { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../../core/types';
import { IngestorError } from '../../core/errors/AppError';
import yauzl from 'yauzl';
import fs from 'fs/promises';
import path from 'path';
import { createWriteStream } from 'fs';

/**
 * Ingestor para archivos ZIP
 */
export class ZipIngestor extends BaseIngestor implements IIngestorContract {
  readonly contract: IngestorContractMetadata = {
    inputType: 'application/zip',
    version: '1.0.0',
    validationSchema: {
      type: 'object',
      properties: {
        magicBytes: { const: '504b0304' }, // PK\x03\x04
      },
    },
    name: 'ZIP Ingestor',
    description: 'Procesa archivos ZIP, incluyendo exports de ChatGPT',
  };

  /**
   * Detecta archivos ZIP por magic bytes y extensión
   */
  async detect(input: InputDescriptor): Promise<DetectionResult> {
    // Verificar magic bytes (PK\x03\x04)
    if (input.magicBytes) {
      if (input.magicBytes.toLowerCase().startsWith('504b0304')) {
        return {
          canProcess: true,
          confidence: 0.95,
          reason: 'ZIP magic bytes detected',
          detectedType: 'application/zip',
        };
      }
    } else {
      // Leer magic bytes si no están disponibles
      try {
        const magicBytes = await this.readMagicBytes(input.path, 4);
        if (magicBytes.toLowerCase().startsWith('504b0304')) {
          return {
            canProcess: true,
            confidence: 0.95,
            reason: 'ZIP magic bytes detected',
            detectedType: 'application/zip',
          };
        }
      } catch (error) {
        // Si no podemos leer, continuar con otros métodos
      }
    }

    // Verificar por extensión
    if (input.extension && ['.zip', '.ZIP'].includes(input.extension)) {
      return {
        canProcess: true,
        confidence: 0.8,
        reason: 'ZIP extension detected',
        detectedType: 'application/zip',
      };
    }

    return {
      canProcess: false,
      confidence: 0,
      reason: 'Not a ZIP file',
    };
  }

  /**
   * Extrae el contenido del ZIP
   */
  async extract(batch: BatchContext): Promise<ExtractionResult> {
    const manifest: ExtractionResult['manifest'] = [];
    const errors: string[] = [];

    try {
      // Abrir el ZIP
      const zipFile = await this.openZip(batch.inputPath);
      
      // Crear directorio de extracción
      await this.ensureDir(batch.extractedDir);

      // Procesar cada entrada del ZIP
      await this.processZipEntries(zipFile, batch.extractedDir, manifest, errors);

      return {
        success: errors.length === 0,
        filesExtracted: manifest.length,
        manifest,
        errors: errors.length > 0 ? errors : undefined,
      };
    } catch (error: any) {
      throw new IngestorError(
        `Failed to extract ZIP: ${error.message}`,
        this.contract.name,
        { batchId: batch.batchId, error: error.message }
      );
    }
  }

  /**
   * Abre un archivo ZIP de forma asíncrona
   */
  private openZip(zipPath: string): Promise<yauzl.ZipFile> {
    return new Promise((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err || !zipfile) {
          reject(err || new Error('Failed to open ZIP file'));
          return;
        }
        resolve(zipfile);
      });
    });
  }

  /**
   * Procesa las entradas del ZIP
   */
  private async processZipEntries(
    zipfile: yauzl.ZipFile,
    extractDir: string,
    manifest: ExtractionResult['manifest'],
    errors: string[]
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      zipfile.readEntry();

      zipfile.on('entry', async (entry) => {
        try {
          // Saltar directorios
          if (/\/$/.test(entry.fileName)) {
            zipfile.readEntry();
            return;
          }

          const extractPath = path.join(extractDir, entry.fileName);
          await this.ensureDir(path.dirname(extractPath));

          // Extraer archivo
          await this.extractEntry(zipfile, entry, extractPath);

          // Agregar al manifest
          const stats = await fs.stat(extractPath);
          manifest.push({
            path: entry.fileName,
            type: this.detectFileType(entry.fileName),
            size: stats.size,
            metadata: {
              compressedSize: entry.compressedSize,
              uncompressedSize: entry.uncompressedSize,
              method: entry.method,
            },
          });

          zipfile.readEntry();
        } catch (error: any) {
          errors.push(`Failed to extract ${entry.fileName}: ${error.message}`);
          zipfile.readEntry();
        }
      });

      zipfile.on('end', () => resolve());
      zipfile.on('error', (err) => reject(err));
    });
  }

  /**
   * Extrae una entrada específica del ZIP
   */
  private extractEntry(
    zipfile: yauzl.ZipFile,
    entry: yauzl.Entry,
    destPath: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      zipfile.openReadStream(entry, (err, readStream) => {
        if (err) {
          reject(err);
          return;
        }

        const writeStream = createWriteStream(destPath);
        readStream.pipe(writeStream);

        writeStream.on('close', () => resolve());
        writeStream.on('error', (err: Error) => reject(err));
        readStream.on('error', (err: Error) => reject(err));
      });
    });
  }

  /**
   * Detecta el tipo de archivo por extensión
   */
  private detectFileType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const typeMap: Record<string, string> = {
      '.json': 'application/json',
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.csv': 'text/csv',
      '.xml': 'application/xml',
    };
    return typeMap[ext] || 'application/octet-stream';
  }

  protected getExpectedExtensions(): string[] {
    return ['.zip'];
  }
}
