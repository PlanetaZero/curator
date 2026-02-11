# 🚀 Guía de Despliegue en Servidor

## Opción 1: Comprimir y Transferir (Recomendado para primera vez)

### Paso 1: Preparar el proyecto localmente

```bash
cd /home/planetazuzu/curator

# Crear .env para producción
cp .env.example .env
# Editar .env con valores de producción

# Compilar
npm install
npm run build
```

### Paso 2: Crear archivo comprimido

```bash
# Crear tar.gz (excluyendo lo innecesario)
tar -czf curator-deploy.tar.gz \
  --exclude='node_modules' \
  --exclude='dist' \
  --exclude='.git' \
  --exclude='*.log' \
  --exclude='data' \
  --exclude='.env' \
  --exclude='src/client' \
  --exclude='src/server' \
  --exclude='src/shared' \
  .
```

### Paso 3: Transferir al servidor

```bash
scp curator-deploy.tar.gz usuario@servidor:/ruta/destino/
```

### Paso 4: En el servidor (SSH)

```bash
ssh usuario@servidor
cd /ruta/destino
tar -xzf curator-deploy.tar.gz
cd curator

npm install --production
npm run setup
cp .env.example .env
nano .env   # OPENCLAW_BASE_DIR=/opt/openclaw
npm run build
npm start
```

---

## Opción 2: Despliegue Directo por SSH (rsync)

### Desde tu máquina local

```bash
cd /home/planetazuzu/curator
npm run build

# Transferir todo (excepto node_modules, .git, etc.)
rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '*.log' \
  --exclude 'data' \
  --exclude 'src/client' \
  --exclude 'src/server' \
  --exclude 'src/shared' \
  ./ usuario@servidor:/opt/curator/

# Instalar y ejecutar en servidor
ssh usuario@servidor "cd /opt/curator && npm install --production && npm run setup && npm start"
```

---

## Opción 3: Script de Despliegue Automático

Crear `scripts/deploy-to-server.sh`:

```bash
#!/bin/bash
SERVER="${1:-usuario@servidor}"
REMOTE_DIR="${2:-/opt/curator}"

npm run build
rsync -avz --delete \
  --exclude 'node_modules' --exclude '.git' \
  --exclude '*.log' --exclude 'data' \
  --exclude 'src/client' --exclude 'src/server' --exclude 'src/shared' \
  ./ "$SERVER:$REMOTE_DIR/"

ssh "$SERVER" "cd $REMOTE_DIR && npm install --production && npm run setup && (sudo systemctl restart curator || npm start)"
```

**Uso**: `chmod +x scripts/deploy-to-server.sh` y luego `./scripts/deploy-to-server.sh usuario@servidor`

---

## Opción 4: Git en Servidor

En el servidor:

```bash
git clone <tu-repo> /opt/curator
cd /opt/curator
npm install --production
npm run setup
cp .env.example .env
nano .env
npm run build
npm start
```

Para actualizar: `git pull && npm install --production && npm run build && sudo systemctl restart curator`

---

## Servicio Systemd (para que arranque solo)

Crear `/etc/systemd/system/curator.service`:

```ini
[Unit]
Description=Curator
After=network.target

[Service]
Type=simple
User=curator
WorkingDirectory=/opt/curator
EnvironmentFile=/opt/curator/.env
ExecStart=/usr/bin/node /opt/curator/dist/cli/index.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Activar: `sudo systemctl enable curator && sudo systemctl start curator`

---

## Variables .env en Servidor

```env
OPENCLAW_BASE_DIR=/opt/openclaw
MAX_CONCURRENT_BATCHES=2
LOG_LEVEL=info
```

---

## Resumen Rápido

| Método | Cuándo usarlo |
|--------|----------------|
| **Comprimir + SCP** | Primera vez, servidor sin Git |
| **rsync + SSH** | Actualizaciones rápidas |
| **Script deploy** | Automatizar cada despliegue |
| **Git + pull** | Desarrollo continuo |

Ver `DEPLOYMENT.md` para más detalle.
