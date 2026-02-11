# 🧪 Guía de Prueba Local - Resumen Ejecutivo

## ✅ Lo que YA está listo

1. ✅ **Estructura completa del proyecto**
2. ✅ **Backend funcional** con todos los endpoints
3. ✅ **Frontend React** básico pero funcional
4. ✅ **Parser de ChatGPT** implementado
5. ✅ **Pipeline de procesamiento** completo
6. ✅ **Integración con Qdrant** (opcional, funciona sin él)
7. ✅ **Base de datos SQLite** con esquemas
8. ✅ **Manejo de errores** mejorado
9. ✅ **Documentación completa**

## 🚀 Pasos para Probar AHORA

### 1. Instalar (2 minutos)

```bash
cd /home/planetazuzu/curator
npm install
```

### 2. Configurar (1 minuto)

```bash
cp .env.example .env
```

Edita `.env` y pon al menos:
```env
AUTH_TOKEN=mi-token-secreto-123
```

### 3. Iniciar (30 segundos)

```bash
npm run dev
```

Deberías ver:
```
🚀 Curator server running on http://localhost:3001
📁 Data directory: ./data
🔐 Auth token: Configurado
```

Y Vite iniciando en puerto 3000.

### 4. Probar (2 minutos)

1. Abre http://localhost:3000 en tu navegador
2. Crea un ZIP de prueba:
   ```bash
   ./test-zip.sh
   ```
3. Sube `test-export.zip` desde la UI
4. Observa cómo se procesa automáticamente

### 5. Verificar (1 minuto)

```bash
# Ver batches
curl http://localhost:3001/api/batches

# Ver estado de un batch (reemplaza ID)
curl http://localhost:3001/api/batches/TU-BATCH-ID/status

# Ver items curados (requiere token)
curl -H "Authorization: Bearer mi-token-secreto-123" \
  http://localhost:3001/api/memory/items
```

## 📋 Lo que Funciona SIN Qdrant

- ✅ Subida de ZIP
- ✅ Procesamiento de conversaciones
- ✅ Curación de memoria
- ✅ Guardado en SQLite
- ✅ API de consulta
- ⚠️ Indexación vectorial (requiere Qdrant)

**La app funciona completamente sin Qdrant**, solo no indexará en la base vectorial.

## 🔧 Si Algo No Funciona

### Error: "Cannot find module"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Error: "Port already in use"
```bash
# Matar procesos
lsof -ti:3001 | xargs kill -9
lsof -ti:3000 | xargs kill -9

# O cambiar puerto en .env
PORT=3002
```

### Batch queda en "pending"
- Revisa los logs del servidor (terminal donde corre `npm run dev`)
- Verifica que el ZIP tenga `conversations.json`
- Verifica permisos: `chmod -R 755 data/`

### Frontend no carga
- Verifica que Vite esté corriendo (debería decir "Local: http://localhost:3000")
- Revisa la consola del navegador (F12)
- Verifica que el proxy esté configurado en `vite.config.ts`

## 📊 Verificar que Funciona

### En la Base de Datos

```bash
# Ver batches
sqlite3 data/curator.db "SELECT id, filename, status FROM batches;"

# Ver conversaciones
sqlite3 data/curator.db "SELECT id, title FROM conversations LIMIT 5;"

# Ver items curados
sqlite3 data/curator.db "SELECT type, LEFT(content, 50) as preview FROM curated_items LIMIT 5;"
```

### En los Archivos

```bash
# Ver ZIPs subidos
ls -lh data/inbox/

# Ver conversaciones históricas
ls -lh data/archive/

# Ver que temp se limpia (debería estar vacío después de procesar)
ls data/temp/
```

## 🎯 Estado Esperado Después de Probar

1. ✅ Batch procesado con status `curated` o `indexed`
2. ✅ Conversaciones guardadas en `data/archive/`
3. ✅ Items curados en la base de datos
4. ✅ UI muestra el batch procesado
5. ✅ API responde correctamente

## 📝 Archivos de Ayuda

- `QUICK_START.md` - Guía rápida detallada
- `CHECKLIST.md` - Checklist completo
- `README.md` - Documentación técnica completa
- `SETUP.md` - Instrucciones de configuración
- `ARCHITECTURE.md` - Arquitectura del sistema

## 🎉 ¡Listo para Probar!

Ejecuta estos 3 comandos y deberías tener la app corriendo:

```bash
npm install
cp .env.example .env
npm run dev
```

Luego abre http://localhost:3000 y sube un ZIP.

**¡Todo debería funcionar ahora!** 🚀
