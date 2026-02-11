/**
 * Monitor del sistema de archivos
 * 
 * Observa el directorio inbox/pending/ y detecta nuevos archivos
 * para procesamiento automático.
 */

import chokidar from 'chokidar';
import { PATHS } from '../../core/constants/paths';
import { CONFIG } from '../../core/constants/config';
import { FileSystemError } from '../../core/errors/AppError';
import fs from 'fs/promises';
import path from 'path';

export type FileDetectedCallback = (filePath: string) => Promise<void>;

export class FileSystemMonitor {
  private watcher: chokidar.FSWatcher | null = null;
  private processingFiles: Set<string> = new Set();
  private callbacks: FileDetectedCallback[] = [];

  /**
   * Inicia el monitoreo del directorio inbox/pending/
   */
  async start(): Promise<void> {
    // Asegurar que el directorio existe
    await fs.mkdir(PATHS.inbox.pending, { recursive: true });
    await fs.mkdir(PATHS.inbox.processing, { recursive: true });

    // Crear watcher
    this.watcher = chokidar.watch(PATHS.inbox.pending, {
      ignored: /(^|[\/\\])\../, // Ignorar archivos ocultos
      persistent: true,
      ignoreInitial: false, // Procesar archivos existentes al inicio
      awaitWriteFinish: {
        stabilityThreshold: CONFIG.monitoring.fileWatchDebounceMs,
        pollInterval: 100,
      },
    });

    // Eventos
    this.watcher.on('add', (filePath) => this.handleFileAdded(filePath));
    this.watcher.on('error', (error) => {
      console.error('FileSystemMonitor error:', error);
    });

    console.log(`📁 Monitoring ${PATHS.inbox.pending} for new files...`);
  }

  /**
   * Detiene el monitoreo
   */
  async stop(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  /**
   * Registra un callback para cuando se detecta un archivo
   */
  onFileDetected(callback: FileDetectedCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * Maneja cuando se añade un archivo
   */
  private async handleFileAdded(filePath: string): Promise<void> {
    // Evitar procesamiento duplicado
    if (this.processingFiles.has(filePath)) {
      return;
    }

    try {
      // Verificar que el archivo aún existe y no está siendo escrito
      const stats = await fs.stat(filePath);
      if (stats.size === 0) {
        // Archivo vacío, ignorar
        return;
      }

      // Mover a processing para evitar procesamiento duplicado
      const fileName = path.basename(filePath);
      const processingPath = path.join(PATHS.inbox.processing, fileName);

      // Crear lock file
      const lockPath = `${processingPath}.lock`;
      try {
        await fs.writeFile(lockPath, JSON.stringify({
          locked_at: new Date().toISOString(),
          original_path: filePath,
        }));
      } catch {
        // Si ya existe lock, otro proceso lo está procesando
        return;
      }

      // Mover archivo
      await fs.rename(filePath, processingPath);
      this.processingFiles.add(processingPath);

      // Notificar callbacks
      for (const callback of this.callbacks) {
        try {
          await callback(processingPath);
        } catch (error) {
          console.error(`Error in file detection callback for ${processingPath}:`, error);
        }
      }

      // Limpiar lock después de procesar
      this.processingFiles.delete(processingPath);
      try {
        await fs.unlink(lockPath);
      } catch {
        // Ignorar errores al limpiar lock
      }
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.error(`Error handling file ${filePath}:`, error);
      }
    }
  }
}
