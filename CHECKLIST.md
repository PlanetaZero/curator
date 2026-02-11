# ✅ Checklist para Probar en Local

## Antes de Empezar

- [ ] Node.js 18+ instalado (`node --version`)
- [ ] npm instalado (`npm --version`)
- [ ] Git instalado (opcional, solo si clonaste el repo)

## Instalación

- [ ] `npm install` ejecutado sin errores
- [ ] Archivo `.env` creado desde `.env.example`
- [ ] `AUTH_TOKEN` configurado en `.env`
- [ ] `QDRANT_URL` configurado en `.env` (o dejado por defecto)

## Qdrant (Opcional)

- [ ] Qdrant corriendo en Docker: `docker run -d -p 6333:6333 qdrant/qdrant`
- [ ] O decidido probar sin Qdrant (la app funcionará igual)

## Iniciar la Aplicación

- [ ] `npm run dev` ejecutado
- [ ] Backend iniciado en http://localhost:3001
- [ ] Frontend iniciado en http://localhost:3000
- [ ] Sin errores en la consola

## Verificación Básica

- [ ] Health check funciona: `curl http://localhost:3001/health`
- [ ] Frontend carga en el navegador: http://localhost:3000
- [ ] No hay errores en la consola del navegador
- [ ] No hay errores en la consola del servidor

## Probar Funcionalidad

- [ ] ZIP de prueba creado: `./test-zip.sh` o manualmente
- [ ] ZIP subido desde la UI
- [ ] Batch aparece en la lista con status `pending`
- [ ] Batch cambia a `processing` automáticamente
- [ ] Batch cambia a `curated` después de procesar
- [ ] Batch cambia a `indexed` (si Qdrant está disponible)

## Verificar Datos

- [ ] Base de datos creada: `ls data/curator.db`
- [ ] Batches en DB: `sqlite3 data/curator.db "SELECT * FROM batches;"`
- [ ] Conversaciones guardadas: `sqlite3 data/curator.db "SELECT * FROM conversations;"`
- [ ] Items curados: `sqlite3 data/curator.db "SELECT * FROM curated_items LIMIT 5;"`

## Probar API

- [ ] `GET /api/batches` retorna lista de batches
- [ ] `GET /api/batches/:id/status` retorna estado y stats
- [ ] `GET /api/memory/items` requiere token y funciona
- [ ] `GET /api/memory/stats` retorna estadísticas

## Verificar Archivos

- [ ] ZIP guardado en `data/inbox/`
- [ ] Conversaciones históricas en `data/archive/`
- [ ] Directorio `data/temp/` se limpia automáticamente

## Si Algo Falla

### Errores Comunes

- [ ] **"Cannot find module"**: `rm -rf node_modules && npm install`
- [ ] **"Port in use"**: Cambiar `PORT` en `.env` o matar proceso
- [ ] **"Qdrant error"**: No es crítico, la app funciona sin Qdrant
- [ ] **"Permission denied"**: `chmod -R 755 data/`
- [ ] **Batch queda en "pending"**: Revisar logs del servidor

### Logs Útiles

```bash
# Ver logs del servidor
# (se muestran en la terminal donde ejecutaste npm run dev)

# Ver errores en la base de datos
sqlite3 data/curator.db ".schema"

# Verificar que Qdrant está corriendo
curl http://localhost:6333/collections
```

## Estado Final Esperado

Después de subir un ZIP exitosamente:

1. ✅ Batch en estado `indexed` (o `curated` si no hay Qdrant)
2. ✅ Conversaciones guardadas en `data/archive/`
3. ✅ Items curados en la base de datos
4. ✅ Items indexados en Qdrant (si está disponible)
5. ✅ Stats muestran números correctos

## Próximos Pasos

Una vez que todo funciona:

- [ ] Leer `README.md` para entender la arquitectura
- [ ] Leer `ARCHITECTURE.md` para detalles técnicos
- [ ] Considerar integrar modelo de embeddings
- [ ] Mejorar la curación con IA más sofisticada
- [ ] Agregar UI de revisión de items curados
