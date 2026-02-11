/**
 * Procesador de archivos ZIP
 * 
 * Extrae y valida archivos ZIP de export de ChatGPT
 */

import yauzl from 'yauzl';
import fs from 'fs';
import path from 'path';
import { validateChatGPTExport } from '../parsers/chatgpt';

const TEMP_DIR = process.env.TEMP_DIR || './data/temp';

export interface ZipExtractionResult {
  conversationsPath: string;
  extractedDir: string;
}

/**
 * Extrae un archivo ZIP y valida su contenido
 */
export async function extractZip(
  zipPath: string,
  extractTo: string
): Promise<ZipExtractionResult> {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err) {
        return reject(new Error(`Error abriendo ZIP: ${err.message}`));
      }

      if (!zipfile) {
        return reject(new Error('No se pudo abrir el archivo ZIP'));
      }

      // Crear directorio de extracción
      if (!fs.existsSync(extractTo)) {
        fs.mkdirSync(extractTo, { recursive: true });
      }

      let conversationsPath: string | null = null;
      let extractedCount = 0;

      zipfile.readEntry();

      zipfile.on('entry', (entry) => {
        // Buscar conversations.json
        if (entry.fileName === 'conversations.json' || 
            entry.fileName.endsWith('/conversations.json')) {
          conversationsPath = path.join(extractTo, 'conversations.json');
        }

        // Extraer archivo
        zipfile.openReadStream(entry, (err, readStream) => {
          if (err) {
            return reject(new Error(`Error leyendo entrada ZIP: ${err.message}`));
          }

          const filePath = path.join(extractTo, entry.fileName);
          const dirPath = path.dirname(filePath);

          // Crear directorios necesarios
          if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
          }

          // Escribir archivo
          const writeStream = fs.createWriteStream(filePath);
          readStream.pipe(writeStream);

          writeStream.on('close', () => {
            extractedCount++;
            zipfile.readEntry();
          });

          writeStream.on('error', (err) => {
            reject(new Error(`Error escribiendo archivo: ${err.message}`));
          });
        });
      });

      zipfile.on('end', () => {
        if (!conversationsPath) {
          return reject(new Error('No se encontró conversations.json en el ZIP'));
        }

        // Validar que el archivo es válido
        if (!validateChatGPTExport(conversationsPath)) {
          return reject(new Error('El archivo conversations.json no es un export válido de ChatGPT'));
        }

        resolve({
          conversationsPath,
          extractedDir: extractTo,
        });
      });

      zipfile.on('error', (err) => {
        reject(new Error(`Error procesando ZIP: ${err.message}`));
      });
    });
  });
}

/**
 * Limpia un directorio temporal
 */
export function cleanupTempDir(dirPath: string): void {
  if (fs.existsSync(dirPath)) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
}
