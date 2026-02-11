# 📚 Referencia Técnica Completa - Curator

**Documento de referencia para desarrollo y mantenimiento**

Este documento contiene toda la información necesaria para entender, modificar y extender el sistema Curator.

---

## 🎯 Propósito del Sistema

Curator es un sistema de procesamiento de contenido **desacoplado**, **observable** y **extensible** que:

1. Detecta archivos en `inbox/pending/`
2. Los procesa según su tipo (ZIP, JSON, texto, etc.)
3. Normaliza el contenido a un modelo común
4. Extrae elementos de memoria (decisiones, errores, tareas, patrones)
5. Genera output estructurado en `output/curated/`

**Principio clave**: Comunicación solo vía sistema de archivos, sin acoplamiento con otros sistemas.

---

## 📁 Estructura del Proyecto

```
curator/
├── src/
│   ├── cli/                    # Punto de entrada principal
│   │   └── index.ts           # CLI que inicia el sistema
│   │
│   ├── core/                   # Núcleo del sistema (NO MODIFICAR)
│   │   ├── contracts/         # Contratos fundamentales
│   │   │   ├── IIngestorContract.ts
│   │   │   └── IStateManager.ts
│   │   ├── types/             # Tipos TypeScript compartidos
│   │   │   └── index.ts
│   │   ├── errors/            # Jerarquía de errores
│   │   │   └── AppError.ts
│   │   └── constants/         # Configuración y rutas
│   │       ├── paths.ts
│   │       └── config.ts
│   │
│   ├── ingestors/              # Sistema de ingestores (EXTENSIBLE)
│   │   ├── registry/          # Registro de ingestores
│   │   │   └── IngestorRegistry.ts
│   │   ├── base/              # Clase base para ingestores
│   │   │   └── BaseIngestor.ts
│   │   └── zip/               # Ingestor ZIP implementado
│   │       └── ZipIngestor.ts
│   │
│   ├── normalizers/            # Sistema de normalizadores (EXTENSIBLE)
│   │   ├── INormalizer.ts     # Contrato
│   │   ├── NormalizerRegistry.ts
│   │   ├── JsonNormalizer.ts  # Normalizador JSON/ChatGPT
│   │   └── TextNormalizer.ts  # Normalizador texto plano
│   │
│   ├── curation/               # Motor de curación
│   │   └── CurationEngine.ts  # Extracción de memoria
│   │
│   ├── pipeline/               # Pipeline de procesamiento
│   │   ├── PipelineOrchestrator.ts  # Coordinador principal
│   │   └── monitors/
│   │       └── FileSystemMonitor.ts  # Detección de archivos
│   │
│   └── state/                  # Gestión de estado
│       └── StateManager.ts     # Estado observable en JSON
│
├── contracts/                  # Contratos y schemas
│   └── state-schema.json       # JSON Schema para estado
│
├── scripts/                    # Scripts auxiliares
│   └── setup-dirs.js          # Crear estructura de directorios
│
└── [documentación .md]         # Varios archivos de documentación
```

---

## 🔄 Flujo de Procesamiento Completo

### Fase 1: Detección y Adquisición

**Archivo**: `src/pipeline/monitors/FileSystemMonitor.ts`

1. `FileSystemMonitor` detecta nuevo archivo en `inbox/pending/`
2. Mueve archivo a `inbox/processing/` con lock file
3. `StateManager.createBatch()` crea estado inicial en `state/batches/batch_<id>.json`

**Estado resultante**: `received`

### Fase 2: Identificación y Validación

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `validateInput()`

1. `IngestorRegistry.findBestIngestor()` evalúa todos los ingestores
2. Selecciona ingestor con mayor confianza
3. `ingestor.validate()` verifica que el input cumple el contrato

**Estado resultante**: `validated`

### Fase 3: Extracción

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `extractContent()`

1. `ingestor.extract()` parsea el contenido
2. Archivos extraídos a `work/batches/<id>/extracted/`
3. Se crea manifest de archivos extraídos

**Estado resultante**: `extracted`

### Fase 4: Normalización

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `normalizeContent()`

1. Recorre archivos en `extracted/`
2. `NormalizerRegistry.findNormalizer()` encuentra normalizador apropiado
3. `normalizer.normalize()` transforma a `CuratedItem[]`
4. Items guardados en `work/batches/<id>/normalized/`

**Normalizadores disponibles**:
- `JsonNormalizer`: Procesa JSON (incluyendo conversations.json de ChatGPT)
- `TextNormalizer`: Procesa texto plano (.txt, .log, .md)

**Estado resultante**: `normalized`

### Fase 5: Curación

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `curateContent()`

1. `CurationEngine.curate()` procesa items normalizados
2. Extrae elementos de memoria:
   - **Decisiones**: "decidí", "voy a", "haré"
   - **Errores/Lecciones**: "error", "aprendí", "fallé"
   - **Tareas abiertas**: "TODO", "pendiente", "necesito"
   - **Patrones**: Análisis de frecuencia de palabras
3. Items curados guardados en `work/batches/<id>/curated/`

**Estado resultante**: `completed`

### Fase 6: Finalización

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `finalizeBatch()`

1. Copia items curados a `output/curated/<id>/items/`
2. Crea `manifest.json` con índice completo
3. Crea `summary.json` con estadísticas
4. Actualiza estado final

**Estado resultante**: `completed`

---

## 🔌 Interfaces y Contratos

### IIngestorContract

**Archivo**: `src/core/contracts/IIngestorContract.ts`

```typescript
interface IIngestorContract {
  readonly contract: {
    inputType: string;        // Tipo MIME o identificador
    version: string;          // Versión semántica
    validationSchema: object; // JSON Schema
    name: string;
    description?: string;
  };
  
  detect(input: InputDescriptor): Promise<DetectionResult>;
  extract(batch: BatchContext): Promise<ExtractionResult>;
  validate(input: InputDescriptor): Promise<boolean>;
}
```

**Implementaciones**:
- `ZipIngestor` en `src/ingestors/zip/ZipIngestor.ts`

### IStateManager

**Archivo**: `src/core/contracts/IStateManager.ts`

```typescript
interface IStateManager {
  createBatch(batchId: string, metadata: BatchMetadata): Promise<void>;
  updateBatch<T extends BatchStatus>(
    batchId: string,
    status: T,
    data: StatusData[T]
  ): Promise<void>;
  getBatch(batchId: string): Promise<BatchState>;
  listBatches(status?: BatchStatus): Promise<string[]>;
  getSystemHealth(): Promise<SystemHealth>;
}
```

**Implementación**: `StateManager` en `src/state/StateManager.ts`

### INormalizer

**Archivo**: `src/normalizers/INormalizer.ts`

```typescript
interface INormalizer {
  canNormalize(contentType: string, filePath: string): Promise<boolean>;
  normalize(filePath: string, sourceId: string): Promise<CuratedItem[]>;
}
```

**Implementaciones**:
- `JsonNormalizer` en `src/normalizers/JsonNormalizer.ts`
- `TextNormalizer` en `src/normalizers/TextNormalizer.ts`

---

## 📊 Modelos de Datos

### BatchState

**Archivo**: `src/core/types/index.ts`

Estado completo de un batch, guardado en `state/batches/batch_<id>.json`:

```typescript
{
  batch_id: string;              // UUID con prefijo "batch_"
  system: {
    app_version: string;
    hostname: string;
    started_at: string;          // ISO datetime
  };
  input: {
    type: string;                // Tipo MIME
    source_path: string;
    original_name: string;
    size_bytes: number;
    hash_sha256: string;
    detected_at: string;         // ISO datetime
  };
  processing: {
    ingestor_used: string;
    stages: Array<{
      name: string;
      status: 'pending' | 'running' | 'completed' | 'failed';
      started_at?: string;
      completed_at?: string;
      duration_ms?: number;
      metrics?: object;
    }>;
    current_stage?: string;
    progress_percentage: number;  // 0-100
  };
  output: {
    items_count: number;
    output_path?: string;
    available_at?: string;
  };
  errors: string[];
  timestamps: {
    created: string;
    last_updated: string;
  };
  status: BatchStatus;
  status_history: Array<{
    status: BatchStatus;
    at: string;
    reason: string;
  }>;
}
```

### CuratedItem (Normalizado)

**Archivo**: `src/core/types/index.ts`

Item normalizado después de la fase 4:

```typescript
{
  id: string;                    // UUID
  sourceId: string;              // Referencia al original
  contentType: string;           // MIME type
  content: unknown;              // Contenido normalizado
  metadata: {
    originalPath: string;
    extractedAt: string;
    normalizedAt: string;
    version: number;
  };
  extractedAt: string;
  normalizedAt: string;
  version: number;
}
```

### CuratedMemoryItem (Curado)

**Archivo**: `src/curation/CurationEngine.ts`

Item curado después de la fase 5:

```typescript
{
  id: string;                    // UUID
  type: 'decision' | 'mistake' | 'lesson' | 'open_loop' | 'pattern' | 'fact';
  content: string;               // Texto extraído
  sourceItemId: string;          // ID del item normalizado origen
  confidence: number;             // 0-1
  tags: string[];                // Tags automáticos
  metadata?: Record<string, unknown>;
}
```

---

## 🛠️ Funciones Principales

### FileSystemMonitor

**Archivo**: `src/pipeline/monitors/FileSystemMonitor.ts`

- `start()`: Inicia monitoreo de `inbox/pending/`
- `stop()`: Detiene monitoreo
- `onFileDetected(callback)`: Registra callback para archivos detectados

### PipelineOrchestrator

**Archivo**: `src/pipeline/PipelineOrchestrator.ts`

- `processFile(filePath)`: Ejecuta pipeline completo para un archivo
- `acquireFile()`: Fase 1 - Adquisición
- `validateInput()`: Fase 2 - Validación
- `extractContent()`: Fase 3 - Extracción
- `normalizeContent()`: Fase 4 - Normalización
- `curateContent()`: Fase 5 - Curación
- `finalizeBatch()`: Fase 6 - Finalización

### StateManager

**Archivo**: `src/state/StateManager.ts`

- `createBatch(batchId, metadata)`: Crea batch nuevo
- `updateBatch(batchId, status, data)`: Actualiza estado (inmutable)
- `getBatch(batchId)`: Obtiene estado completo
- `listBatches(status?)`: Lista batches filtrados
- `getSystemHealth()`: Estado de salud del sistema

### IngestorRegistry

**Archivo**: `src/ingestors/registry/IngestorRegistry.ts`

- `register(ingestor)`: Registra un ingestor
- `findBestIngestor(input)`: Encuentra mejor ingestor para input
- `getByType(inputType, version?)`: Obtiene ingestor por tipo
- `listAll()`: Lista todos los ingestores

### NormalizerRegistry

**Archivo**: `src/normalizers/NormalizerRegistry.ts`

- `register(normalizer)`: Registra un normalizador
- `findNormalizer(contentType, filePath)`: Encuentra normalizador apropiado
- `listAll()`: Lista todos los normalizadores

### CurationEngine

**Archivo**: `src/curation/CurationEngine.ts`

- `curate(items, options)`: Cura items normalizados
- `extractDecisions(text, sourceId)`: Extrae decisiones
- `extractMistakes(text, sourceId)`: Extrae errores/lecciones
- `extractOpenLoops(text, sourceId)`: Extrae tareas abiertas
- `extractPatterns(items)`: Extrae patrones

---

## 📂 Estructura de Directorios del Sistema

**Base**: `/opt/openclaw` (configurable vía `OPENCLAW_BASE_DIR`)

```
/opt/openclaw/
├── contracts/              # Solo lectura (definiciones)
│   ├── state-schema.json
│   └── ingestors/
│
├── inbox/                  # Controlado por OpenClaw
│   ├── pending/           # ← Archivos nuevos aquí
│   └── processing/        # Bloqueo durante procesamiento
│
├── work/                   # Controlado por la app
│   ├── batches/
│   │   └── batch_<UUID>/
│   │       ├── original/   # Input inmutable
│   │       ├── extracted/  # Contenido extraído
│   │       ├── normalized/ # Items normalizados
│   │       └── curated/    # Items curados
│   └── temp/              # Espacio temporal
│
├── state/                  # Escrito por la app (observable)
│   ├── batches/
│   │   └── batch_<UUID>.json
│   ├── system/
│   │   └── health.json
│   └── metrics/
│
├── output/                 # Consumido por OpenClaw
│   ├── curated/
│   │   └── batch_<UUID>/
│   │       ├── items/      # Items curados individuales
│   │       ├── manifest.json
│   │       └── summary.json
│   └── errors/
│
└── archive/                # Solo OpenClaw mueve aquí
```

---

## ⚙️ Configuración

**Archivo**: `.env`

```env
# Base directory
OPENCLAW_BASE_DIR=/opt/openclaw

# Procesamiento
MAX_CONCURRENT_BATCHES=2
BATCH_TIMEOUT_MS=3600000
TEMP_CLEANUP_INTERVAL_MS=300000

# Monitoreo
FILE_WATCH_DEBOUNCE_MS=1000
HEALTH_CHECK_INTERVAL_MS=30000

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

**Archivo**: `src/core/constants/config.ts`

Constantes del sistema (leídas de `.env` o defaults).

---

## 🔧 Cómo Extender el Sistema

### Agregar un Nuevo Ingestor

1. Crear clase en `src/ingestors/<tipo>/<Tipo>Ingestor.ts`:

```typescript
import { BaseIngestor } from '../base/BaseIngestor';
import type { IIngestorContract } from '../../core/contracts/IIngestorContract';
import type { InputDescriptor, DetectionResult, BatchContext, ExtractionResult } from '../../core/types';

export class MiIngestor extends BaseIngestor implements IIngestorContract {
  readonly contract = {
    inputType: 'application/mi-tipo',
    version: '1.0.0',
    validationSchema: { /* JSON Schema */ },
    name: 'Mi Ingestor',
  };

  async detect(input: InputDescriptor): Promise<DetectionResult> {
    // Lógica de detección
  }

  async extract(batch: BatchContext): Promise<ExtractionResult> {
    // Lógica de extracción
  }
}
```

2. Registrar en `src/cli/index.ts`:

```typescript
import { MiIngestor } from '../ingestors/mi-tipo/MiIngestor';

function registerIngestors(registry: IngestorRegistry): void {
  registry.register(new ZipIngestor());
  registry.register(new MiIngestor());  // ← Añadir
}
```

### Agregar un Nuevo Normalizador

1. Crear clase en `src/normalizers/<Tipo>Normalizer.ts`:

```typescript
import { INormalizer } from './INormalizer';
import { CuratedItem } from '../core/types';

export class MiNormalizer implements INormalizer {
  async canNormalize(contentType: string, filePath: string): Promise<boolean> {
    // Lógica de detección
  }

  async normalize(filePath: string, sourceId: string): Promise<CuratedItem[]> {
    // Lógica de normalización
  }
}
```

2. Registrar en `src/normalizers/NormalizerRegistry.ts`:

```typescript
constructor() {
  this.register(new JsonNormalizer());
  this.register(new TextNormalizer());
  this.register(new MiNormalizer());  // ← Añadir
}
```

### Personalizar Curación

**Archivo**: `src/pipeline/PipelineOrchestrator.ts` → `curateContent()`

Modificar opciones de curación:

```typescript
this.curatedItems = await this.curationEngine.curate(this.normalizedItems, {
  minConfidence: 0.5,        // Cambiar umbral
  extractDecisions: true,
  extractMistakes: true,
  extractOpenLoops: true,
  extractPatterns: false,    // Desactivar patrones
});
```

---

## 🐛 Debugging y Troubleshooting

### Ver Estado de un Batch

```bash
cat /opt/openclaw/state/batches/batch_<id>.json
```

### Ver Health del Sistema

```bash
cat /opt/openclaw/state/system/health.json
```

### Ver Logs

El sistema escribe a `stdout`. En desarrollo:
```bash
npm run dev
```

En producción (systemd):
```bash
journalctl -u curator -f
```

### Verificar Procesamiento

1. Colocar archivo en `inbox/pending/`
2. Verificar que se mueve a `inbox/processing/`
3. Ver estado en `state/batches/batch_<id>.json`
4. Ver resultados en `output/curated/batch_<id>/`

### Errores Comunes

**Batch queda en "pending"**:
- Verificar logs del proceso
- Verificar permisos en directorios
- Verificar que el archivo no esté corrupto

**Batch falla en "extracting"**:
- Verificar que el ingestor puede procesar el tipo
- Verificar logs para error específico
- Verificar espacio en disco

**Normalización falla**:
- Verificar que existe normalizador para el tipo
- Verificar formato del archivo
- Verificar logs para error específico

---

## 📝 Comandos Útiles

```bash
# Desarrollo
npm run dev              # Iniciar con recarga automática
npm run typecheck        # Verificar tipos TypeScript

# Producción
npm run build            # Compilar a dist/
npm start                # Ejecutar compilado

# Setup
npm run setup            # Crear estructura de directorios
npm install              # Instalar dependencias

# Testing (cuando se implementen)
npm test                 # Ejecutar tests
npm run test:ui          # UI de tests
```

---

## 🔍 Puntos de Entrada Clave

### Inicio del Sistema

**Archivo**: `src/cli/index.ts`

- `main()`: Función principal
- `initialize()`: Crea directorios necesarios
- `registerIngestors()`: Registra todos los ingestores
- `processDetectedFile()`: Procesa archivo detectado

### Procesamiento de Archivo

**Archivo**: `src/pipeline/PipelineOrchestrator.ts`

- `processFile(filePath)`: Punto de entrada para procesar un archivo
- Maneja todo el flujo desde adquisición hasta finalización

### Detección de Archivos

**Archivo**: `src/pipeline/monitors/FileSystemMonitor.ts`

- `start()`: Inicia watcher de `inbox/pending/`
- `handleFileAdded()`: Maneja cuando se detecta un archivo

---

## 📦 Dependencias Principales

- `chokidar`: Monitoreo de sistema de archivos
- `yauzl`: Extracción de archivos ZIP
- `uuid`: Generación de IDs únicos
- `zod`: Validación de esquemas
- `winston`: Logging (configurado pero no usado aún)
- `ajv`: Validación JSON Schema (para futuras validaciones)

---

## 🎯 Estados del Batch

```typescript
type BatchStatus = 
  | 'received'      // Batch creado
  | 'validated'     // Input validado
  | 'extracting'     // En extracción
  | 'extracted'     // Extracción completada
  | 'normalizing'   // En normalización
  | 'normalized'    // Normalización completada
  | 'curating'      // En curación
  | 'completed'     // Procesamiento completado
  | 'failed';       // Error en procesamiento
```

---

## 🔐 Principios de Diseño

1. **Inmutabilidad**: Input original nunca se modifica
2. **Observabilidad**: Todo el estado es visible en JSON
3. **Extensibilidad**: Nuevos módulos sin tocar core
4. **Fallo elegante**: Errores documentados, sistema continúa
5. **Contratos explícitos**: Interfaces claras y documentadas
6. **Separación de responsabilidades**: Cada módulo una función

---

## 📚 Archivos de Documentación

- `README.md`: Guía rápida
- `ARCHITECTURE.md`: Arquitectura completa
- `CONTRACTS.md`: Especificación de contratos
- `DEPLOYMENT.md`: Guía de despliegue
- `EXTENSION_GUIDE.md`: Cómo extender el sistema
- `FUNCIONALIDAD_COMPLETA.md`: Resumen de funcionalidad
- `VERIFICACION_FINAL.md`: Verificación de requisitos
- `REFERENCIA_TECNICA.md`: Este archivo

---

## 🚨 Notas Importantes

1. **NO modificar** `src/core/` sin entender completamente el impacto
2. **Siempre** extender, nunca modificar clases base directamente
3. **Registrar** nuevos módulos en los registries correspondientes
4. **Mantener** inmutabilidad del estado
5. **Documentar** cambios en este archivo si son significativos

---

**Última actualización**: 2026-02-06
**Versión del sistema**: 1.0.0
