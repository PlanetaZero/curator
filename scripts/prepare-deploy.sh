#!/bin/bash
# Prepara archivo comprimido para transferir al servidor

set -e
cd "$(dirname "$0")/.."

echo "Compilando..."
npm run build

ARCHIVE="curator-deploy-$(date +%Y%m%d-%H%M%S).tar.gz"
echo "Creando $ARCHIVE..."
tar -czf "$ARCHIVE" \
  --exclude='node_modules' --exclude='.git' \
  --exclude='*.log' --exclude='data' --exclude='.env' \
  --exclude='src/client' --exclude='src/server' --exclude='src/shared' \
  --exclude='*.md' --exclude='test-zip.sh' --exclude='iniciar.sh' \
  .

echo "Creado: $ARCHIVE"
echo "Transferir: scp $ARCHIVE planeta@192.168.1.139:/tmp/"
echo "En servidor: tar -xzf $ARCHIVE && cd curator && npm install --production && npm run setup && npm start"
