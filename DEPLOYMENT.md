# Guía de Despliegue

## Requisitos

- **Node.js** 18+ (LTS recomendado)
- **Sistema de archivos** con permisos de lectura/escritura en el directorio base
- **Sistema operativo**: Linux, macOS o Windows (con soporte para watchers de archivos)

## Instalación

### 1. Clonar o copiar el proyecto

```bash
git clone <repo> curator
cd curator
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

```bash
cp .env.example .env
```

Editar `.env` según el entorno:

| Variable | Descripción | Default |
|----------|-------------|---------|
| `OPENCLAW_BASE_DIR` | Directorio raíz del sistema | `/opt/openclaw` |
| `MAX_CONCURRENT_BATCHES` | Batches procesados en paralelo | `2` |
| `BATCH_TIMEOUT_MS` | Timeout por batch (ms) | `3600000` |
| `FILE_WATCH_DEBOUNCE_MS` | Debounce del watcher (ms) | `1000` |
| `HEALTH_CHECK_INTERVAL_MS` | Intervalo de health check (ms) | `30000` |
| `LOG_LEVEL` | Nivel de log | `info` |

### 4. Crear estructura de directorios

```bash
npm run setup
```

O manualmente:

```bash
export BASE="${OPENCLAW_BASE_DIR:-/opt/openclaw}"
mkdir -p "$BASE"/{inbox/pending,inbox/processing,work/batches,work/temp,state/batches,state/system,state/metrics,output/curated,output/errors,archive}
```

### 5. Compilar (producción)

```bash
npm run build
```

### 6. Iniciar

```bash
npm start
```

En desarrollo con recarga:

```bash
npm run dev
```

## Ejecución como servicio (systemd)

Crear `/etc/systemd/system/curator.service`:

```ini
[Unit]
Description=Curator - Sistema de curación de contenido
After=network.target

[Service]
Type=simple
User=curator
WorkingDirectory=/opt/curator
Environment=NODE_ENV=production
EnvironmentFile=/opt/curator/.env
ExecStart=/usr/bin/node dist/cli/index.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Habilitar e iniciar:

```bash
sudo systemctl daemon-reload
sudo systemctl enable curator
sudo systemctl start curator
sudo systemctl status curator
```

## Docker (opcional)

Ejemplo de `Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
ENV OPENCLAW_BASE_DIR=/data
VOLUME /data
CMD ["node", "dist/cli/index.js"]
```

Construir y ejecutar:

```bash
docker build -t curator .
docker run -d \
  -v /opt/openclaw:/data \
  -e OPENCLAW_BASE_DIR=/data \
  --name curator \
  curator
```

## Verificación

- **Logs**: El proceso escribe a stdout; en systemd usar `journalctl -u curator -f`.
- **Estado**: Revisar `$OPENCLAW_BASE_DIR/state/system/health.json`.
- **Procesamiento**: Añadir un archivo en `inbox/pending/` y comprobar que aparece un batch en `state/batches/` y resultados en `output/curated/`.

## Límites y buenas prácticas

- Asegurar espacio en disco suficiente en `work/` y `output/`.
- No modificar archivos en `inbox/processing/` manualmente (locks).
- Hacer copias de seguridad de `state/` si se necesita historial de procesamiento.
- Ajustar `MAX_CONCURRENT_BATCHES` según CPU y I/O del servidor.
