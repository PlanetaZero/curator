# Guía para Añadir Nuevos Ingestores

Esta guía explica cómo extender Curator con un nuevo tipo de ingesta **sin modificar el core**.

## Pasos resumidos

1. Crear una clase que implemente `IIngestorContract` (o extienda `BaseIngestor`).
2. Implementar `detect()`, `extract()` y opcionalmente `validate()`.
3. Registrar el ingestor en el registro (en `src/cli/index.ts` o vía plugin).

## 1. Crear el módulo del ingestor

Estructura recomendada:

```
src/ingestors/
└── mi-tipo/
    ├── MiTipoIngestor.ts
    └── index.ts
```

## 2. Implementar el contrato

### Opción A: Extender BaseIngestor (recomendado)

```typescript
// src/ingestors/mi-tipo/MiTipoIngestor.ts
import { BaseIngestor } from '../base/BaseIngestor';
import type { IIngestorContract, IngestorContractMetadata } from '../../core/contracts/IIngestorContract';
import type { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../../core/types';

export class MiTipoIngestor extends BaseIngestor implements IIngestorContract {
  readonly contract: IngestorContractMetadata = {
    inputType: 'application/mi-tipo',  // o un identificador único
    version: '1.0.0',
    validationSchema: {
      type: 'object',
      properties: {
        magicBytes: { type: 'string' },
        extension: { type: 'string' },
      },
    },
    name: 'Mi Tipo Ingestor',
    description: 'Procesa archivos de tipo X',
  };

  protected getExpectedExtensions(): string[] {
    return ['.mitipo', '.mt'];
  }

  async detect(input: InputDescriptor): Promise<DetectionResult> {
    // 1. Por extensión
    if (input.extension && this.getExpectedExtensions().includes(input.extension.toLowerCase())) {
      return {
        canProcess: true,
        confidence: 0.8,
        reason: `Extension ${input.extension} matches`,
        detectedType: this.contract.inputType,
      };
    }

    // 2. Por magic bytes (si aplica)
    if (!input.magicBytes) {
      try {
        input.magicBytes = await this.readMagicBytes(input.path, 8);
      } catch {
        return { canProcess: false, confidence: 0, reason: 'Cannot read file' };
      }
    }
    if (input.magicBytes.startsWith('4d495449')) {  // ejemplo: "MITI" en hex
      return {
        canProcess: true,
        confidence: 0.95,
        reason: 'Magic bytes match',
        detectedType: this.contract.inputType,
      };
    }

    return { canProcess: false, confidence: 0, reason: 'No match' };
  }

  async extract(batch: BatchContext): Promise<ExtractionResult> {
    const manifest: ExtractionResult['manifest'] = [];
    await this.ensureDir(batch.extractedDir);

    // Leer, parsear y escribir archivos en batch.extractedDir
    // ...

    return {
      success: true,
      filesExtracted: manifest.length,
      manifest,
    };
  }
}
```

### Opción B: Implementar IIngestorContract directamente

Si no quieres usar `BaseIngestor`, implementa los tres métodos:

- `detect(input: InputDescriptor): Promise<DetectionResult>`
- `extract(batch: BatchContext): Promise<ExtractionResult>`
- `validate(input: InputDescriptor): Promise<boolean>`

y la propiedad `contract: IngestorContractMetadata`.

## 3. Registrar el ingestor

En `src/cli/index.ts`, en la función `registerIngestors()`:

```typescript
import { MiTipoIngestor } from '../ingestors/mi-tipo/MiTipoIngestor';

function registerIngestors(registry: IngestorRegistry): void {
  registry.register(new ZipIngestor());
  registry.register(new MiTipoIngestor());  // añadir esta línea
  // ...
}
```

## 4. Contrato JSON (opcional)

Para documentación y validación externa, puedes añadir:

`contracts/ingestors/mi-tipo-contract.json`:

```json
{
  "inputType": "application/mi-tipo",
  "version": "1.0.0",
  "name": "Mi Tipo Ingestor",
  "validationSchema": {
    "type": "object",
    "properties": {
      "magicBytes": { "type": "string" },
      "extension": { "enum": [".mitipo", ".mt"] }
    }
  }
}
```

## Reglas importantes

- **Inmutabilidad**: No modificar el archivo original; usar `batch.originalDir` para copia si hace falta.
- **Rutas**: Escribir solo en `batch.extractedDir` (y en fases posteriores en `normalizedDir` / `curatedDir` según el pipeline).
- **Errores**: Lanzar `IngestorError` con nombre del ingestor y contexto para que el pipeline marque el batch como fallido y quede trazado.
- **Detect**: Debe ser rápido; no hacer I/O pesado. Para validación completa usar `validate()` o la fase de extracción.

## Ejemplo completo: Ingestor de texto plano

```typescript
// src/ingestors/text/TextIngestor.ts
import { BaseIngestor } from '../base/BaseIngestor';
import type { IIngestorContract, IngestorContractMetadata } from '../../core/contracts/IIngestorContract';
import type { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../../core/types';
import fs from 'fs/promises';
import path from 'path';

export class TextIngestor extends BaseIngestor implements IIngestorContract {
  readonly contract: IngestorContractMetadata = {
    inputType: 'text/plain',
    version: '1.0.0',
    validationSchema: {},
    name: 'Text Ingestor',
    description: 'Procesa archivos de texto plano',
  };

  protected getExpectedExtensions(): string[] {
    return ['.txt', '.log', '.md', '.text'];
  }

  async detect(input: InputDescriptor): Promise<DetectionResult> {
    if (input.extension && this.getExpectedExtensions().includes(input.extension.toLowerCase())) {
      return {
        canProcess: true,
        confidence: 0.85,
        reason: `Text extension: ${input.extension}`,
        detectedType: 'text/plain',
      };
    }
    return { canProcess: false, confidence: 0, reason: 'Not a text file' };
  }

  async extract(batch: BatchContext): Promise<ExtractionResult> {
    await this.ensureDir(batch.extractedDir);
    const name = path.basename(batch.inputPath);
    const dest = path.join(batch.extractedDir, name);
    await fs.copyFile(batch.inputPath, dest);
    const stat = await fs.stat(dest);
    return {
      success: true,
      filesExtracted: 1,
      manifest: [{ path: name, type: 'text/plain', size: stat.size }],
    };
  }
}
```

Después de crear la clase, regístrala en `registerIngestors()` y el sistema la usará automáticamente para archivos que coincidan en `detect()`.
