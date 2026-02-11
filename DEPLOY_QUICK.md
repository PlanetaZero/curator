# ⚡ Despliegue Rápido

## Opción A: Comprimir y llevar al servidor

```bash
cd /home/planetazuzu/curator
./scripts/prepare-deploy.sh
```

Se crea `curator-deploy-YYYYMMDD-HHMMSS.tar.gz`. Luego:

```bash
scp curator-deploy-*.tar.gz planeta@192.168.1.139:/tmp/
```

En el servidor:

```bash
ssh planeta@192.168.1.139
cd /opt
sudo tar -xzf /tmp/curator-deploy-*.tar.gz
cd curator
sudo npm install --production
sudo npm run setup
sudo cp .env.example .env
# Editar .env: OPENCLAW_BASE_DIR=/opt/openclaw
sudo npm run build
sudo npm start
```

---

## Opción B: Despliegue directo por SSH

Servidor configurado: **planeta@192.168.1.139**

```bash
./scripts/deploy-to-server.sh
```

Para otro servidor: `./scripts/deploy-to-server.sh otro@ip /ruta`

El script compila, sube los archivos y en el servidor instala dependencias y ejecuta.

---

## Opción C: Manual con rsync

```bash
npm run build
rsync -avz --delete \
  --exclude 'node_modules' --exclude '.git' --exclude 'data' \
  --exclude 'src/client' --exclude 'src/server' --exclude 'src/shared' \
  ./ planeta@192.168.1.139:/opt/curator/

ssh planeta@192.168.1.139 "cd /opt/curator && npm install --production && npm run setup && npm start"
```

---

Más detalle en **DEPLOY.md**.
