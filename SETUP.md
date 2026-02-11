# Guía de Configuración Inicial

## Pasos Rápidos

### 1. Instalar Dependencias

```bash
npm install
```

### 2. Configurar Variables de Entorno

```bash
cp .env.example .env
```

Edita `.env` y configura al menos:
- `AUTH_TOKEN`: Token secreto para proteger endpoints de memoria
- `QDRANT_URL`: URL de tu instancia Qdrant (default: http://localhost:6333)

### 3. Iniciar Qdrant (si no está corriendo)

```bash
# Con Docker
docker run -p 6333:6333 qdrant/qdrant

# O instalar localmente según documentación de Qdrant
```

### 4. Iniciar la Aplicación

```bash
# Desarrollo (servidor + frontend)
npm run dev

# O solo servidor
npm run dev:server
```

El servidor estará en `http://localhost:3001`
El frontend estará en `http://localhost:3000`

### 5. Probar la Aplicación

1. Abre `http://localhost:3000` en tu navegador
2. Sube un archivo ZIP de export de ChatGPT
3. Observa el estado del procesamiento en la UI

## Verificación

### Verificar Base de Datos

```bash
# SQLite está en ./data/curator.db
sqlite3 ./data/curator.db "SELECT * FROM batches LIMIT 5;"
```

### Verificar Qdrant

```bash
# Verificar que Qdrant está corriendo
curl http://localhost:6333/collections

# Deberías ver las colecciones creadas automáticamente
```

### Verificar Endpoints

```bash
# Health check
curl http://localhost:3001/health

# Listar batches
curl http://localhost:3001/api/batches

# Obtener memoria (requiere token)
curl -H "Authorization: Bearer tu-token" http://localhost:3001/api/memory/items
```

## Estructura de Directorios Generada

Después de la primera ejecución, se crearán:

```
data/
├── curator.db          # Base de datos SQLite
├── inbox/              # ZIPs subidos
├── temp/               # Extracciones temporales
└── archive/            # Conversaciones históricas
```

## Troubleshooting

### Error: "Cannot find module"

```bash
# Reinstalar dependencias
rm -rf node_modules package-lock.json
npm install
```

### Error: "Qdrant connection failed"

- Verifica que Qdrant esté corriendo: `curl http://localhost:6333/health`
- Revisa `QDRANT_URL` en `.env`
- La app continuará sin Qdrant, pero no indexará memoria

### Error: "Permission denied" en data/

```bash
# Asegurar permisos
chmod -R 755 data/
```

### Puerto ya en uso

Cambia `PORT` en `.env` o mata el proceso:

```bash
# Encontrar proceso
lsof -i :3001

# Matar proceso
kill -9 <PID>
```

## Próximos Pasos

1. **Integrar modelo de embeddings**: Modifica `src/server/qdrant/client.ts` para generar embeddings reales
2. **Mejorar curación**: Extiende `src/server/curation/curator.ts` con lógica más sofisticada
3. **Agregar UI de revisión**: Crea interfaz para aceptar/rechazar items curados
4. **Configurar producción**: Usa variables de entorno apropiadas y considera usar PM2 o similar
