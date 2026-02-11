/**
 * Registry de normalizadores disponibles
 */

import { INormalizer } from './INormalizer';
import { JsonNormalizer } from './JsonNormalizer';
import { TextNormalizer } from './TextNormalizer';

export class NormalizerRegistry {
  private normalizers: INormalizer[] = [];

  constructor() {
    // Registrar normalizadores por defecto
    this.register(new JsonNormalizer());
    this.register(new TextNormalizer());
  }

  /**
   * Registra un normalizador
   */
  register(normalizer: INormalizer): void {
    this.normalizers.push(normalizer);
  }

  /**
   * Encuentra el normalizador apropiado para un archivo
   */
  async findNormalizer(contentType: string, filePath: string): Promise<INormalizer | null> {
    for (const normalizer of this.normalizers) {
      if (await normalizer.canNormalize(contentType, filePath)) {
        return normalizer;
      }
    }
    return null;
  }

  /**
   * Lista todos los normalizadores registrados
   */
  listAll(): INormalizer[] {
    return [...this.normalizers];
  }
}

// Instancia singleton
export const normalizerRegistry = new NormalizerRegistry();
