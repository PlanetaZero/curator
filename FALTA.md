# Lo que faltaba y se ha añadido

## Completado

### 1. **Compilación (build)**
- **Problema**: `tsconfig.json` tenía `noEmit: true`, así que `npm run build` no generaba `dist/`.
- **Solución**: Añadido `tsconfig.build.json` que extiende el base y emite a `dist/`.
- **Uso**: `npm run build` → compila a `dist/`; `npm start` ejecuta `node dist/cli/index.js`.

### 2. **Rutas de batch**
- **Problema**: El `batchId` ya es `batch_<uuid>`, pero en rutas se añadía de nuevo `batch_`, generando nombres como `batch_batch_<uuid>.json` o carpetas `batch_batch_<uuid>`.
- **Solución**: En `paths.ts` se usan `batchId` directamente en:
  - `getBatchStatePath(batchId)` → `${batchId}.json`
  - `getBatchWorkDir(batchId)` → carpeta `batchId`
  - `getBatchOutputDir(batchId)` → carpeta `batchId`
- En `StateManager.listBatches()` el id del archivo es ahora `file.replace(/\.json$/, '')` (sin quitar el prefijo `batch_`), para ser consistente con el resto del sistema.

### 3. **Documentación**
- **DEPLOYMENT.md**: Guía de despliegue (requisitos, instalación, variables de entorno, systemd, Docker, verificación).
- **EXTENSION_GUIDE.md**: Cómo añadir nuevos ingestores (pasos, ejemplo con `BaseIngestor`, ejemplo de ingestor de texto plano, registro en el CLI).

### 4. **Script de directorios**
- **Script**: `scripts/setup-dirs.js` crea la estructura de directorios bajo `OPENCLAW_BASE_DIR` (por defecto `/opt/openclaw`).
- **Uso**: `npm run setup`.
- **package.json**: Añadido el script `"setup": "node scripts/setup-dirs.js"`.

## Resumen de comandos

```bash
npm run setup    # Crear directorios base (inbox, work, state, output, etc.)
npm run build    # Compilar TypeScript a dist/
npm start        # Ejecutar en producción
npm run dev      # Ejecutar en desarrollo con tsx (sin compilar)
```

## Si algo sigue fallando

- **Build**: Revisar que no haya errores de tipos con `npm run typecheck`.
- **Rutas**: Asegurarse de que `OPENCLAW_BASE_DIR` (o el directorio por defecto) existe y tiene permisos; si quieres usar otra ruta, crear antes los directorios con `npm run setup` después de configurar `.env`.
- **Ingestores**: Ver `EXTENSION_GUIDE.md` para añadir o depurar un nuevo tipo de ingesta.
