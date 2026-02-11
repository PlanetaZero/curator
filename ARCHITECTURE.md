# Arquitectura del Sistema Curator

## Visión General

Curator es un sistema de procesamiento de contenido **desacoplado**, **observable** y **extensible** diseñado para funcionar como columna vertebral de ingesta de datos. Opera completamente mediante sistema de archivos, sin acoplamiento directo con otros sistemas.

## Principios Arquitectónicos

### 1. Separación de Responsabilidades

Cada etapa del pipeline es un módulo independiente e intercambiable:

- **Detección**: Identifica el tipo de archivo
- **Identificación**: Selecciona el ingestor apropiado
- **Extracción**: Parsea el contenido según el tipo
- **Normalización**: Transforma a modelo común
- **Curación**: Aplica reglas de negocio
- **Persistencia**: Guarda resultados estructurados

### 2. Inmutabilidad

- **Input original**: Siempre preservado en `work/batches/<id>/original/`
- **Procesamiento**: Cada etapa genera nuevas versiones, nunca modifica anteriores
- **Estado**: Solo se añade al historial, nunca se modifica

### 3. Contratos Explícitos

- **IIngestorContract**: Interfaz que todos los ingestores deben implementar
- **JSON Schemas**: Validación de estado y contratos
- **Tipos TypeScript**: Garantía de tipos en tiempo de compilación

### 4. Observabilidad por Diseño

- **Estado en JSON**: Todo el estado es visible en archivos JSON
- **Trazabilidad completa**: Historial de cambios de estado
- **Métricas intrínsecas**: Duración, progreso, errores

## Estructura del Sistema de Archivos

```
/opt/openclaw/
├── contracts/              # Definiciones (solo lectura)
│   ├── state-schema.json
│   └── ingestors/
│       └── *.json
│
├── inbox/                  # Entrada (OpenClaw controla)
│   ├── pending/           # Archivos nuevos aquí
│   └── processing/        # Bloqueo durante procesamiento
│
├── work/                   # Procesamiento (App controla)
│   ├── batches/
│   │   └── batch_<UUID>/
│   │       ├── original/   # Input inmutable
│   │       ├── extracted/  # Contenido extraído
│   │       ├── normalized/ # Datos normalizados
│   │       └── curated/    # Resultados curados
│   └── temp/              # Espacio temporal
│
├── state/                  # Observabilidad (App escribe)
│   ├── batches/
│   │   └── batch_<UUID>.json
│   ├── system/
│   │   └── health.json
│   └── metrics/
│
├── output/                 # Resultados (OpenClaw consume)
│   ├── curated/
│   │   └── batch_<UUID>/
│   │       ├── items/
│   │       ├── summary.json
│   │       └── manifest.json
│   └── errors/
│
└── archive/                # Histórico (solo OpenClaw mueve)
```

## Flujo de Procesamiento

### Fase 1: Detección y Adquisición

1. **FileSystemMonitor** detecta nuevo archivo en `inbox/pending/`
2. Mueve a `inbox/processing/` con lock file
3. **StateManager** crea estado inicial en `state/batches/`

### Fase 2: Identificación y Enrutamiento

4. **IngestorRegistry** evalúa todos los ingestores registrados
5. Selecciona el ingestor con mayor confianza
6. Valida contra el contrato del ingestor

### Fase 3: Procesamiento por Etapas

7. **Extracción**: Ingestor parsea contenido → `work/batches/<id>/extracted/`
8. **Normalización**: Transforma a modelo común → `work/batches/<id>/normalized/`
9. **Curación**: Aplica reglas → `work/batches/<id>/curated/`

### Fase 4: Finalización

10. **StateManager** actualiza estado a `completed`
11. Resultados movidos a `output/curated/<id>/`
12. Lock file removido

## Componentes Principales

### Core Module

- **Contracts**: `IIngestorContract`, `IStateManager`
- **Types**: Tipos fundamentales del sistema
- **Errors**: Jerarquía de errores
- **Constants**: Rutas y configuración

### Ingestors Module

- **Registry**: Descubrimiento dinámico de ingestores
- **Base**: Clase base para implementar ingestores
- **Zip**: Implementación específica para ZIP
- **Future**: Plantilla para nuevos ingestores

### Pipeline Module

- **Orchestrator**: Coordina todas las etapas
- **Monitors**: FileSystemMonitor para detección
- **Stages**: Etapas individuales del pipeline

### State Module

- **StateManager**: Gestión de estado observable
- **Schemas**: JSON Schemas para validación

## Extensibilidad

### Agregar un Nuevo Ingestor

1. Crear clase que extienda `BaseIngestor`
2. Implementar `detect()` y `extract()`
3. Registrar en `IngestorRegistry`

```typescript
class MyIngestor extends BaseIngestor {
  readonly contract = {
    inputType: 'application/my-type',
    version: '1.0.0',
    // ...
  };
  
  async detect(input: InputDescriptor): Promise<DetectionResult> {
    // Lógica de detección
  }
  
  async extract(batch: BatchContext): Promise<ExtractionResult> {
    // Lógica de extracción
  }
}

// Registrar
registry.register(new MyIngestor());
```

### Agregar una Nueva Etapa

1. Extender `PipelineOrchestrator`
2. Añadir método privado para la etapa
3. Integrar en el flujo principal

## Observabilidad

### Estado de Batch

Cada batch tiene un archivo JSON en `state/batches/batch_<id>.json` con:

- Estado actual y historial
- Métricas de cada etapa
- Errores encontrados
- Progreso porcentual

### Salud del Sistema

`state/system/health.json` contiene:

- Estado general (healthy/degraded/unhealthy)
- Número de batches activos
- Batches en procesamiento
- Batches con errores

### Métricas

`state/metrics/` puede contener métricas agregadas (futuro).

## Manejo de Errores

- **Errores de ingestor**: Capturados y documentados en estado
- **Errores de pipeline**: Marcan batch como `failed` pero no detienen el sistema
- **Errores de sistema**: Logueados y reportados en health check

## Configuración

Todas las rutas y límites son configurables vía variables de entorno:

- `OPENCLAW_BASE_DIR`: Directorio base (default: `/opt/openclaw`)
- `MAX_CONCURRENT_BATCHES`: Límite de procesamiento paralelo
- `BATCH_TIMEOUT_MS`: Timeout por batch
- `LOG_LEVEL`: Nivel de logging

## Testing

El sistema está diseñado para testing:

- **Unit tests**: Cada módulo es testeable independientemente
- **Integration tests**: Pipeline completo con archivos de prueba
- **Contract tests**: Validación de contratos de ingestores

## Despliegue

1. Instalar dependencias: `npm install`
2. Configurar variables de entorno
3. Crear estructura de directorios (automático)
4. Iniciar: `npm start`

El sistema funciona como daemon, monitoreando continuamente `inbox/pending/`.
