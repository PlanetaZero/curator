/**
 * Motor de curación completo
 * 
 * Extrae elementos atómicos de contenido normalizado:
 * - Decisiones
 * - Errores / Lecciones
 * - Tareas abiertas
 * - Patrones
 */

import { CuratedItem } from '../core/types';
import { v4 as uuidv4 } from 'uuid';

export interface CurationOptions {
  minConfidence?: number;
  extractDecisions?: boolean;
  extractMistakes?: boolean;
  extractOpenLoops?: boolean;
  extractPatterns?: boolean;
}

export interface CuratedMemoryItem {
  id: string;
  type: 'decision' | 'mistake' | 'lesson' | 'open_loop' | 'pattern' | 'fact';
  content: string;
  sourceItemId: string;
  confidence: number;
  tags: string[];
  metadata?: Record<string, unknown>;
}

/**
 * Motor de curación
 */
export class CurationEngine {
  /**
   * Cura un conjunto de items normalizados
   */
  async curate(
    items: CuratedItem[],
    options: CurationOptions = {}
  ): Promise<CuratedMemoryItem[]> {
    const {
      minConfidence = 0.3,
      extractDecisions = true,
      extractMistakes = true,
      extractOpenLoops = true,
      extractPatterns = true,
    } = options;

    const curated: CuratedMemoryItem[] = [];

    for (const item of items) {
      const text = this.extractText(item);
      if (!text) continue;

      // Extraer decisiones
      if (extractDecisions) {
        curated.push(...this.extractDecisions(text, item.id));
      }

      // Extraer errores y lecciones
      if (extractMistakes) {
        curated.push(...this.extractMistakes(text, item.id));
      }

      // Extraer tareas abiertas
      if (extractOpenLoops) {
        curated.push(...this.extractOpenLoops(text, item.id));
      }
    }

    // Extraer patrones (análisis global)
    if (extractPatterns) {
      curated.push(...this.extractPatterns(items));
    }

    // Filtrar por confianza mínima
    return curated.filter(item => item.confidence >= minConfidence);
  }

  /**
   * Extrae texto de un item normalizado
   */
  private extractText(item: CuratedItem): string {
    if (typeof item.content === 'string') {
      return item.content;
    }
    
    if (typeof item.content === 'object' && item.content !== null) {
      // Intentar extraer texto de objetos
      if ('content' in item.content && typeof item.content.content === 'string') {
        return item.content.content;
      }
      if ('text' in item.content && typeof item.content.text === 'string') {
        return item.content.text;
      }
      if ('parts' in item.content && Array.isArray(item.content.parts)) {
        return item.content.parts.filter((p: any) => typeof p === 'string').join(' ');
      }
    }
    
    return '';
  }

  /**
   * Extrae decisiones del texto
   */
  private extractDecisions(text: string, sourceItemId: string): CuratedMemoryItem[] {
    const items: CuratedMemoryItem[] = [];
    const decisionPatterns = [
      /decid[íi] (?:que|hacer|implementar|usar|elegir)/i,
      /voy a (?:implementar|hacer|usar|crear|construir)/i,
      /(?:eleg[íi]|opt[ée] por|seleccion[ée])/i,
      /(?:har[ée]|implementar[ée]|construir[ée])/i,
    ];

    const sentences = text.split(/[.!?]\s+/);

    for (const sentence of sentences) {
      for (const pattern of decisionPatterns) {
        if (pattern.test(sentence)) {
          items.push({
            id: uuidv4(),
            type: 'decision',
            content: sentence.trim(),
            sourceItemId,
            confidence: 0.6,
            tags: ['auto-curated', 'decision'],
            metadata: {
              pattern: pattern.toString(),
            },
          });
          break;
        }
      }
    }

    return items;
  }

  /**
   * Extrae errores y lecciones
   */
  private extractMistakes(text: string, sourceItemId: string): CuratedMemoryItem[] {
    const items: CuratedMemoryItem[] = [];
    const mistakePatterns = [
      /(?:error|fall[ée]|no funcion[óo]|problema)/i,
      /(?:aprend[íi]|me di cuenta|lecci[óo]n|mejor pr[áa]ctica)/i,
    ];

    const sentences = text.split(/[.!?]\s+/);

    for (const sentence of sentences) {
      if (mistakePatterns.some(p => p.test(sentence))) {
        const isLesson = /(?:aprend|lecci|mejor pr)/i.test(sentence);
        
        items.push({
          id: uuidv4(),
          type: isLesson ? 'lesson' : 'mistake',
          content: sentence.trim(),
          sourceItemId,
          confidence: 0.5,
          tags: ['auto-curated', isLesson ? 'lesson' : 'mistake'],
          metadata: {
            detectedAs: isLesson ? 'lesson' : 'mistake',
          },
        });
      }
    }

    return items;
  }

  /**
   * Extrae tareas abiertas
   */
  private extractOpenLoops(text: string, sourceItemId: string): CuratedMemoryItem[] {
    const items: CuratedMemoryItem[] = [];
    const loopPatterns = [
      /(?:TODO|FIXME|PENDIENTE|por hacer)/i,
      /(?:necesito|debo|falta|pendiente de)/i,
      /(?:a[úu]n no|todav[íi]a no|sin hacer)/i,
    ];

    const sentences = text.split(/[.!?]\s+/);

    for (const sentence of sentences) {
      if (loopPatterns.some(p => p.test(sentence))) {
        items.push({
          id: uuidv4(),
          type: 'open_loop',
          content: sentence.trim(),
          sourceItemId,
          confidence: 0.7,
          tags: ['auto-curated', 'open-loop'],
          metadata: {},
        });
      }
    }

    return items;
  }

  /**
   * Extrae patrones de todos los items
   */
  private extractPatterns(items: CuratedItem[]): CuratedMemoryItem[] {
    const curated: CuratedMemoryItem[] = [];
    const wordCounts = new Map<string, number>();
    
    // Extraer todo el texto
    const allText = items
      .map(item => this.extractText(item))
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const words = allText.split(/\s+/);
    
    // Contar palabras significativas
    for (const word of words) {
      if (word.length > 4) {
        wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
      }
    }

    // Identificar palabras frecuentes (patrones)
    const threshold = Math.max(5, words.length / 50);
    
    for (const [word, count] of wordCounts.entries()) {
      if (count >= threshold) {
        curated.push({
          id: uuidv4(),
          type: 'pattern',
          content: `Patrón frecuente: "${word}" (aparece ${count} veces)`,
          sourceItemId: items[0]?.id || 'unknown',
          confidence: Math.min(0.8, count / threshold / 10),
          tags: ['auto-curated', 'pattern'],
          metadata: {
            pattern: word,
            frequency: count,
          },
        });
      }
    }

    return curated;
  }
}
