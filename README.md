# Curator - Sistema de Curación de Contenido

Sistema de procesamiento de contenido **desacoplado**, **observable** y **extensible** diseñado para funcionar como columna vertebral de ingesta de datos.

## Características Principales

- ✅ **Desacoplado**: Comunicación solo vía sistema de archivos
- ✅ **Observable**: Todo el estado visible en archivos JSON
- ✅ **Extensible**: Nuevos ingestores se añaden sin modificar el core
- ✅ **Robusto**: Manejo elegante de errores
- ✅ **Inmutable**: Input original siempre preservado

## Instalación

```bash
npm install
```

## Configuración

1. Copiar `.env.example` a `.env`
2. Configurar `OPENCLAW_BASE_DIR` (default: `/opt/openclaw`)
3. Ajustar otros parámetros según necesidad

## Uso

### Desarrollo

```bash
npm run dev
```

### Producción

```bash
npm run build
npm start
```

## Estructura de Directorios

El sistema crea automáticamente la siguiente estructura:

```
/opt/openclaw/
├── inbox/pending/      # Coloca archivos aquí para procesar
├── work/batches/      # Procesamiento temporal
├── state/batches/     # Estado observable (JSON)
├── output/curated/    # Resultados procesados
└── ...
```

## Cómo Funciona

1. Coloca un archivo en `inbox/pending/`
2. El sistema lo detecta automáticamente
3. Lo procesa según su tipo (detectado automáticamente)
4. El estado es visible en `state/batches/batch_<id>.json`
5. Los resultados están en `output/curated/batch_<id>/`

## Ingestores Disponibles

- **ZIP**: Procesa archivos ZIP (incluyendo exports de ChatGPT)

## Extender el Sistema

Ver `ARCHITECTURE.md` y `CONTRACTS.md` para detalles sobre cómo agregar nuevos ingestores.

## Documentación

- `ARCHITECTURE.md`: Arquitectura completa del sistema
- `CONTRACTS.md`: Especificación de contratos e interfaces
- `contracts/state-schema.json`: Schema JSON para estado

## Licencia

MIT
