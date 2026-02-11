# 🚀 Inicio Rápido - Probar en Local

## Paso 1: Instalar Dependencias

```bash
npm install
```

## Paso 2: Configurar Variables de Entorno

```bash
# Crear archivo .env desde el ejemplo
cp .env.example .env
```

**IMPORTANTE**: Edita `.env` y configura al menos:
```env
AUTH_TOKEN=test-token-123
QDRANT_URL=http://localhost:6333
```

> **Nota**: Si no tienes Qdrant corriendo, la app funcionará igual pero no indexará memoria.

## Paso 3: Iniciar Qdrant (Opcional pero Recomendado)

### Opción A: Con Docker (Recomendado)

```bash
docker run -d \
  --name qdrant \
  -p 6333:6333 \
  -p 6334:6334 \
  qdrant/qdrant
```

### Opción B: Sin Qdrant

La aplicación funcionará sin Qdrant, pero los items no se indexarán en la base vectorial.

## Paso 4: Iniciar la Aplicación

```bash
# Modo desarrollo (servidor + frontend con hot reload)
npm run dev
```

Esto iniciará:
- **Backend**: http://localhost:3001
- **Frontend**: http://localhost:3000

## Paso 5: Probar la Aplicación

### 5.1 Abrir el Frontend

Abre tu navegador en: **http://localhost:3000**

### 5.2 Subir un Archivo ZIP

1. Necesitas un export de ChatGPT (archivo ZIP)
2. Si no tienes uno, puedes crear un ZIP de prueba con el `example-conversations.json`:

```bash
# Crear ZIP de prueba
zip test-export.zip example-conversations.json
```

3. Sube el ZIP desde la interfaz web

### 5.3 Verificar el Procesamiento

- Observa el estado del batch en la UI
- Los estados posibles son:
  - `pending` → `processing` → `curated` → `indexed`
  - O `error` si algo falla

### 5.4 Verificar en la Base de Datos

```bash
# Ver batches procesados
sqlite3 data/curator.db "SELECT id, filename, status FROM batches;"

# Ver conversaciones
sqlite3 data/curator.db "SELECT id, title, message_count FROM conversations LIMIT 5;"

# Ver items curados
sqlite3 data/curator.db "SELECT type, content FROM curated_items LIMIT 5;"
```

## Paso 6: Probar la API

### Health Check

```bash
curl http://localhost:3001/health
```

### Listar Batches

```bash
curl http://localhost:3001/api/batches
```

### Ver Estado de un Batch

```bash
# Reemplaza BATCH_ID con un ID real
curl http://localhost:3001/api/batches/BATCH_ID/status
```

### Consultar Memoria (requiere token)

```bash
# Reemplaza test-token-123 con tu AUTH_TOKEN
curl -H "Authorization: Bearer test-token-123" \
  http://localhost:3001/api/memory/items
```

## Verificación Rápida

### ✅ Checklist

- [ ] Dependencias instaladas (`npm install`)
- [ ] Archivo `.env` creado y configurado
- [ ] Servidor iniciado (`npm run dev`)
- [ ] Frontend accesible en http://localhost:3000
- [ ] Health check responde: `{"status":"ok"}`
- [ ] Puedes subir un ZIP
- [ ] El batch se procesa correctamente

## Troubleshooting Rápido

### Error: "Cannot find module"

```bash
rm -rf node_modules package-lock.json
npm install
```

### Error: "Port already in use"

```bash
# Cambiar puerto en .env
PORT=3002
```

O matar el proceso:
```bash
lsof -ti:3001 | xargs kill -9
lsof -ti:3000 | xargs kill -9
```

### Error: "Qdrant connection failed"

**No es crítico**. La app funciona sin Qdrant. Solo verás un warning en los logs.

### El batch queda en "pending"

- Revisa los logs del servidor para ver errores
- Verifica que el ZIP contenga `conversations.json`
- Verifica permisos en `data/`:

```bash
chmod -R 755 data/
```

### Frontend no carga

- Verifica que Vite esté corriendo (puerto 3000)
- Revisa la consola del navegador
- Verifica que el proxy esté configurado en `vite.config.ts`

## Próximos Pasos

Una vez que funcione:

1. **Integrar modelo de embeddings**: Modifica `src/server/qdrant/client.ts`
2. **Mejorar curación**: Extiende `src/server/curation/curator.ts`
3. **Agregar UI de revisión**: Crea interfaz para aceptar/rechazar items

## Comandos Útiles

```bash
# Solo servidor (sin frontend)
npm run dev:server

# Solo frontend (sin servidor)
npm run dev:client

# Verificar tipos TypeScript
npm run typecheck

# Build para producción
npm run build

# Iniciar producción
npm start
```
