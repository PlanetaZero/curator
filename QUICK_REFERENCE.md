# ⚡ Referencia Rápida - Curator

**Guía rápida para desarrollo y debugging**

## 🚀 Comandos Esenciales

```bash
npm install          # Instalar dependencias
npm run setup        # Crear directorios base
npm run dev          # Desarrollo (con recarga)
npm run build        # Compilar
npm start            # Producción
npm run typecheck    # Verificar tipos
```

## 📂 Estructura de Archivos Clave

```
src/
├── cli/index.ts                    # ← Punto de entrada
├── pipeline/PipelineOrchestrator.ts # ← Pipeline principal
├── pipeline/monitors/FileSystemMonitor.ts # ← Detección archivos
├── state/StateManager.ts           # ← Gestión de estado
├── ingestors/registry/              # ← Registrar nuevos ingestores aquí
├── normalizers/                     # ← Registrar nuevos normalizadores aquí
└── curation/CurationEngine.ts      # ← Motor de curación
```

## 🔍 Debugging Rápido

### Ver estado de batch
```bash
cat /opt/openclaw/state/batches/batch_<id>.json | jq
```

### Ver health del sistema
```bash
cat /opt/openclaw/state/system/health.json | jq
```

### Ver items curados
```bash
ls /opt/openclaw/output/curated/batch_<id>/items/
cat /opt/openclaw/output/curated/batch_<id>/manifest.json | jq
```

### Ver logs en tiempo real
```bash
npm run dev  # Ver en terminal
```

## 🐛 Problemas Comunes

| Problema | Solución |
|----------|----------|
| Batch en "pending" | Verificar logs, permisos, espacio disco |
| Error en extracción | Verificar formato del archivo, ingestor apropiado |
| Normalización falla | Verificar que existe normalizador para el tipo |
| No detecta archivos | Verificar que `inbox/pending/` existe y tiene permisos |

## 📝 Agregar Nuevo Ingestor

1. Crear `src/ingestors/<tipo>/<Tipo>Ingestor.ts`
2. Extender `BaseIngestor`
3. Implementar `detect()` y `extract()`
4. Registrar en `src/cli/index.ts` → `registerIngestors()`

## 📝 Agregar Nuevo Normalizador

1. Crear `src/normalizers/<Tipo>Normalizer.ts`
2. Implementar `INormalizer`
3. Registrar en `src/normalizers/NormalizerRegistry.ts`

## 🔗 Archivos de Referencia

- `REFERENCIA_TECNICA.md` - Documentación completa
- `ARCHITECTURE.md` - Arquitectura del sistema
- `CONTRACTS.md` - Contratos e interfaces
- `EXTENSION_GUIDE.md` - Guía de extensión

## ⚙️ Variables de Entorno Importantes

```env
OPENCLAW_BASE_DIR=/opt/openclaw    # Directorio base
MAX_CONCURRENT_BATCHES=2           # Batches paralelos
LOG_LEVEL=info                      # Nivel de log
```

## 📊 Estados del Batch

`received` → `validated` → `extracting` → `extracted` → `normalizing` → `normalized` → `curating` → `completed`

O `failed` en cualquier punto.

## 🎯 Flujo Rápido

1. Archivo en `inbox/pending/` → Detectado automáticamente
2. Movido a `inbox/processing/` → Procesamiento inicia
3. Estado en `state/batches/batch_<id>.json` → Observable
4. Resultados en `output/curated/batch_<id>/` → Listo para consumo

---

**Para detalles completos ver**: `REFERENCIA_TECNICA.md`
