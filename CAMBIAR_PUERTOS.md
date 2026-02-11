# 🔧 Cambiar Puertos

## Puertos por Defecto (Actualizados)

- **Backend (API)**: `3002`
- **Frontend (UI)**: `3003`

## Cómo Cambiar los Puertos

### Opción 1: Usar Variables de Entorno (Recomendado)

Edita el archivo `.env`:

```env
# Backend
PORT=3002

# Frontend
VITE_PORT=3003
```

Luego reinicia la aplicación:
```bash
npm run dev
```

### Opción 2: Cambiar en los Archivos

#### Backend (`src/server/index.ts`)

Busca:
```typescript
const PORT = process.env.PORT || 3002;
```

Cambia `3002` por el puerto que quieras.

#### Frontend (`vite.config.ts`)

Busca:
```typescript
const FRONTEND_PORT = parseInt(process.env.VITE_PORT || '3003');
```

Cambia `3003` por el puerto que quieras.

Y también actualiza el proxy:
```typescript
target: `http://localhost:${BACKEND_PORT}`,
```

## Verificar Puertos Disponibles

```bash
# Ver qué está usando un puerto específico
lsof -i :3002
lsof -i :3003

# Ver todos los puertos en uso
netstat -tuln | grep LISTEN
```

## Puertos Alternativos Sugeridos

Si los puertos están ocupados, puedes usar:

- Backend: `3002`, `3004`, `3005`, `8000`, `8001`
- Frontend: `3003`, `3006`, `3007`, `8080`, `8081`

Solo asegúrate de que:
1. El puerto del backend esté en `.env` como `PORT=...`
2. El puerto del frontend esté en `.env` como `VITE_PORT=...`
3. El proxy en `vite.config.ts` apunte al puerto correcto del backend

## Ejemplo: Usar Puertos 4000 y 4001

1. Edita `.env`:
```env
PORT=4000
VITE_PORT=4001
```

2. Edita `vite.config.ts` (el proxy se actualiza automáticamente si usas variables de entorno)

3. Reinicia:
```bash
npm run dev
```

4. Accede a: `http://localhost:4001`
