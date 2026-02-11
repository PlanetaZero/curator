/**
 * Normalizador para archivos de texto plano
 */

import { INormalizer } from './INormalizer';
import { CuratedItem } from '../core/types';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';

export class TextNormalizer implements INormalizer {
  async canNormalize(contentType: string, filePath: string): Promise<boolean> {
    // Verificar tipo MIME
    if (contentType.startsWith('text/')) {
      return true;
    }
    
    // Verificar extensión
    const ext = path.extname(filePath).toLowerCase();
    const textExtensions = ['.txt', '.log', '.md', '.text', '.readme'];
    if (textExtensions.includes(ext)) {
      return true;
    }
    
    return false;
  }

  async normalize(filePath: string, sourceId: string): Promise<CuratedItem[]> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const stats = await fs.stat(filePath);
      
      // Dividir en párrafos o líneas significativas
      const chunks = this.splitIntoChunks(content);
      
      const items: CuratedItem[] = [];
      
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i].trim();
        if (chunk.length === 0) continue;
        
        items.push({
          id: uuidv4(),
          sourceId: `${sourceId}:chunk_${i}`,
          contentType: 'text/plain',
          content: chunk,
          metadata: {
            originalPath: filePath,
            extractedAt: new Date().toISOString(),
            normalizedAt: new Date().toISOString(),
            version: 1,
            chunkIndex: i,
            totalChunks: chunks.length,
            fileSize: stats.size,
          } as CuratedItem['metadata'],
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
        });
      }
      
      // Si no hay chunks (archivo vacío o solo espacios), crear un item vacío
      if (items.length === 0) {
        items.push({
          id: uuidv4(),
          sourceId,
          contentType: 'text/plain',
          content: '',
          metadata: {
            originalPath: filePath,
            extractedAt: new Date().toISOString(),
            normalizedAt: new Date().toISOString(),
            version: 1,
            empty: true,
          } as CuratedItem['metadata'],
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
        });
      }
      
      return items;
    } catch (error: any) {
      return [{
        id: uuidv4(),
        sourceId,
        contentType: 'text/plain',
        content: {
          error: 'Failed to read text file',
          message: error.message,
          path: filePath,
        },
        metadata: {
          originalPath: filePath,
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
        },
        extractedAt: new Date().toISOString(),
        normalizedAt: new Date().toISOString(),
        version: 1,
      }];
    }
  }

  /**
   * Divide el texto en chunks significativos
   */
  private splitIntoChunks(content: string): string[] {
    // Dividir por párrafos (doble salto de línea)
    const paragraphs = content.split(/\n\s*\n/);
    
    // Si hay muchos párrafos pequeños, unirlos
    if (paragraphs.length > 50) {
      // Dividir por líneas individuales si hay demasiados párrafos
      return content.split('\n').filter(line => line.trim().length > 0);
    }
    
    return paragraphs;
  }
}
