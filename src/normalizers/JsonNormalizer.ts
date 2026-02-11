/**
 * Normalizador para archivos JSON
 * 
 * Especialmente diseñado para conversations.json de ChatGPT
 */

import { INormalizer } from './INormalizer';
import { CuratedItem } from '../core/types';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';

export class JsonNormalizer implements INormalizer {
  async canNormalize(contentType: string, filePath: string): Promise<boolean> {
    // Verificar tipo MIME
    if (contentType === 'application/json' || contentType === 'text/json') {
      return true;
    }
    
    // Verificar extensión
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.json') {
      return true;
    }
    
    return false;
  }

  async normalize(filePath: string, sourceId: string): Promise<CuratedItem[]> {
    const items: CuratedItem[] = [];
    
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);
      
      // Detectar si es un export de ChatGPT (conversations.json)
      if (this.isChatGPTExport(data)) {
        return await this.normalizeChatGPTExport(filePath, sourceId, data);
      }
      
      // JSON genérico: crear un item por cada objeto/array significativo
      return await this.normalizeGenericJson(filePath, sourceId, data);
    } catch (error: any) {
      // Si falla, crear un item con el error
      return [{
        id: uuidv4(),
        sourceId,
        contentType: 'application/json',
        content: {
          error: 'Failed to parse JSON',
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
   * Verifica si el JSON es un export de ChatGPT
   */
  private isChatGPTExport(data: any): boolean {
    // Estructura típica de ChatGPT: tiene mapping y puede tener title
    if (Array.isArray(data)) {
      return data.some(item => item.mapping && typeof item.mapping === 'object');
    }
    return data.mapping && typeof data.mapping === 'object';
  }

  /**
   * Normaliza un export de ChatGPT
   */
  private async normalizeChatGPTExport(
    filePath: string,
    sourceId: string,
    data: any
  ): Promise<CuratedItem[]> {
    const items: CuratedItem[] = [];
    const exports = Array.isArray(data) ? data : [data];
    
    for (const exportData of exports) {
      // Crear un item por conversación
      const conversationId = Object.keys(exportData.mapping || {})[0] || 'unknown';
      
      items.push({
        id: uuidv4(),
        sourceId: `${sourceId}:${conversationId}`,
        contentType: 'application/json+chatgpt',
        content: {
          type: 'chatgpt_conversation',
          title: exportData.title || 'Untitled',
          conversationId,
          createTime: exportData.create_time,
          updateTime: exportData.update_time,
          messageCount: Object.keys(exportData.mapping || {}).length,
          raw: exportData, // Preservar datos originales
        },
        metadata: {
          originalPath: filePath,
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
          chatgptExport: true,
        } as CuratedItem['metadata'],
        extractedAt: new Date().toISOString(),
        normalizedAt: new Date().toISOString(),
        version: 1,
      });
    }
    
    return items;
  }

  /**
   * Normaliza JSON genérico
   */
  private async normalizeGenericJson(
    filePath: string,
    sourceId: string,
    data: any
  ): Promise<CuratedItem[]> {
    const items: CuratedItem[] = [];
    
    if (Array.isArray(data)) {
      // Array: crear un item por elemento
      for (let i = 0; i < data.length; i++) {
        items.push({
          id: uuidv4(),
          sourceId: `${sourceId}[${i}]`,
          contentType: 'application/json',
          content: data[i],
          metadata: {
            originalPath: filePath,
            extractedAt: new Date().toISOString(),
            normalizedAt: new Date().toISOString(),
            version: 1,
            arrayIndex: i,
          } as CuratedItem['metadata'],
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
        });
      }
    } else if (typeof data === 'object' && data !== null) {
      // Objeto: crear un item con el objeto completo
      items.push({
        id: uuidv4(),
        sourceId,
        contentType: 'application/json',
        content: data,
        metadata: {
          originalPath: filePath,
          extractedAt: new Date().toISOString(),
          normalizedAt: new Date().toISOString(),
          version: 1,
        },
        extractedAt: new Date().toISOString(),
        normalizedAt: new Date().toISOString(),
        version: 1,
      });
    }
    
    return items;
  }
}
