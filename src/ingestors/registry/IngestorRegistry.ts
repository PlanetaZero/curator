/**
 * Registro de ingestores disponibles
 * 
 * Implementa el patrón Registry para descubrimiento dinámico
 * de ingestores disponibles en el sistema.
 */

import { IIngestorContract } from '../../core/contracts/IIngestorContract';
import { InputDescriptor, DetectionResult } from '../../core/types';

/**
 * Registro central de ingestores
 * 
 * Permite registrar y descubrir ingestores dinámicamente.
 */
export class IngestorRegistry {
  private ingestors: Map<string, IIngestorContract> = new Map();

  /**
   * Registra un ingestor en el sistema
   */
  register(ingestor: IIngestorContract): void {
    const key = `${ingestor.contract.inputType}@${ingestor.contract.version}`;
    this.ingestors.set(key, ingestor);
  }

  /**
   * Encuentra el mejor ingestor para un input dado
   * 
   * Evalúa todos los ingestores registrados y retorna el que
   * tenga mayor confianza en la detección.
   */
  async findBestIngestor(input: InputDescriptor): Promise<IIngestorContract | null> {
    const results: Array<{ ingestor: IIngestorContract; result: DetectionResult }> = [];

    // Evaluar todos los ingestores
    for (const ingestor of this.ingestors.values()) {
      try {
        const result = await ingestor.detect(input);
        if (result.canProcess) {
          results.push({ ingestor, result });
        }
      } catch (error) {
        // Si un ingestor falla en detección, lo ignoramos
        console.warn(`Ingestor ${ingestor.contract.name} falló en detección:`, error);
      }
    }

    // Ordenar por confianza y retornar el mejor
    if (results.length === 0) {
      return null;
    }

    results.sort((a, b) => b.result.confidence - a.result.confidence);
    return results[0].ingestor;
  }

  /**
   * Obtiene un ingestor por su tipo
   */
  getByType(inputType: string, version?: string): IIngestorContract | null {
    if (version) {
      return this.ingestors.get(`${inputType}@${version}`) || null;
    }

    // Buscar la versión más reciente
    let best: IIngestorContract | null = null;
    let bestVersion = '0.0.0';

    for (const [key, ingestor] of this.ingestors.entries()) {
      if (key.startsWith(`${inputType}@`)) {
        const ingestorVersion = ingestor.contract.version;
        if (this.compareVersions(ingestorVersion, bestVersion) > 0) {
          best = ingestor;
          bestVersion = ingestorVersion;
        }
      }
    }

    return best;
  }

  /**
   * Lista todos los ingestores registrados
   */
  listAll(): IIngestorContract[] {
    return Array.from(this.ingestors.values());
  }

  /**
   * Compara dos versiones semánticas
   */
  private compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const part1 = parts1[i] || 0;
      const part2 = parts2[i] || 0;
      if (part1 > part2) return 1;
      if (part1 < part2) return -1;
    }
    return 0;
  }
}

// Instancia singleton del registro
export const ingestorRegistry = new IngestorRegistry();
