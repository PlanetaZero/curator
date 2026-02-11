# Contratos del Sistema

## IIngestorContract

Interfaz fundamental que todos los ingestores deben implementar.

### Propiedades Requeridas

```typescript
interface IIngestorContract {
  readonly contract: {
    inputType: string;        // Tipo MIME o identificador único
    version: string;          // Versión semántica (ej: "1.0.0")
    validationSchema: object;  // JSON Schema para validación
    name: string;             // Nombre descriptivo
    description?: string;      // Descripción opcional
  };
}
```

### Métodos

#### `detect(input: InputDescriptor): Promise<DetectionResult>`

Evalúa si el ingestor puede procesar el input dado.

**InputDescriptor**:
- `path`: Ruta completa al archivo
- `name`: Nombre del archivo
- `size`: Tamaño en bytes
- `extension`: Extensión (opcional)
- `mimeType`: Tipo MIME (opcional)
- `magicBytes`: Primeros bytes en hex (opcional)
- `hash`: Hash SHA256 (opcional)

**DetectionResult**:
- `canProcess`: boolean
- `confidence`: número 0-1
- `reason`: string descriptivo
- `detectedType`: string (opcional)

#### `extract(batch: BatchContext): Promise<ExtractionResult>`

Extrae y estructura el contenido del input.

**BatchContext**:
- `batchId`: UUID del batch
- `inputPath`: Ruta al archivo original
- `workDir`: Directorio base de trabajo
- `originalDir`: Directorio para original (inmutable)
- `extractedDir`: Directorio para contenido extraído
- `normalizedDir`: Directorio para datos normalizados
- `curatedDir`: Directorio para resultados curados

**ExtractionResult**:
- `success`: boolean
- `filesExtracted`: número de archivos extraídos
- `manifest`: Array de archivos con metadatos
- `errors`: Array de errores (opcional)

#### `validate(input: InputDescriptor): Promise<boolean>`

Valida que el input cumple con el contrato.

## IStateManager

Interfaz para gestión de estado observable.

### Métodos

#### `createBatch(batchId: string, metadata: BatchMetadata): Promise<void>`

Crea un nuevo batch y registra su estado inicial.

#### `updateBatch<T extends BatchStatus>(batchId: string, status: T, data: StatusData[T]): Promise<void>`

Actualiza el estado de un batch de forma inmutable.

#### `getBatch(batchId: string): Promise<BatchState>`

Obtiene el estado actual de un batch.

#### `listBatches(status?: BatchStatus): Promise<string[]>`

Lista todos los batches, opcionalmente filtrados por estado.

#### `getSystemHealth(): Promise<SystemHealth>`

Obtiene el estado de salud del sistema.

## BatchState Schema

Ver `contracts/state-schema.json` para el schema JSON completo.

### Estados Posibles

- `received`: Batch creado, esperando validación
- `validated`: Input validado contra contrato
- `extracting`: En proceso de extracción
- `extracted`: Extracción completada
- `normalizing`: En proceso de normalización
- `normalized`: Normalización completada
- `curating`: En proceso de curación
- `completed`: Procesamiento completado exitosamente
- `failed`: Procesamiento falló

## Ejemplo de Contrato de Ingestor

```json
{
  "inputType": "application/zip",
  "version": "1.0.0",
  "validationSchema": {
    "type": "object",
    "properties": {
      "magicBytes": {
        "const": "504b0304"
      }
    }
  },
  "name": "ZIP Ingestor",
  "description": "Procesa archivos ZIP, incluyendo exports de ChatGPT"
}
```

## Validación de Contratos

Los contratos pueden validarse usando JSON Schema (AJV) y los tipos TypeScript garantizan cumplimiento en tiempo de compilación.
