#!/bin/bash
# Despliegue a servidor por SSH
# Uso: ./scripts/deploy-to-server.sh [usuario@servidor] [directorio_remoto]
#
# Si directorio empieza por /opt, usa sudo rsync (el usuario remoto debe tener sudo).

SERVER="${1:-planeta@192.168.1.139}"
REMOTE_DIR="${2:-~/curator}"

set -e
cd "$(dirname "$0")/.."

echo "Desplegando a $SERVER:$REMOTE_DIR"
npm run build

RSYNC_OPTS=()
[[ "$REMOTE_DIR" == /opt* ]] && RSYNC_OPTS=(--rsync-path="sudo rsync")

rsync -avz --delete "${RSYNC_OPTS[@]}" \
  --exclude 'node_modules' --exclude '.git' \
  --exclude '*.log' --exclude 'data' --exclude '.env' \
  --exclude 'src/client' --exclude 'src/server' --exclude 'src/shared' \
  --exclude '*.md' --exclude 'test-zip.sh' --exclude 'iniciar.sh' \
  ./ "$SERVER:$REMOTE_DIR/"

ssh "$SERVER" "cd $REMOTE_DIR && npm install --production && npm run setup && (sudo systemctl restart curator 2>/dev/null || npm start &)"
echo "Listo."
