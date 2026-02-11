# 🔧 Solución: La página no carga

## Problema

Si `http://localhost:3003` no carga, generalmente es porque:

1. **Las dependencias no están instaladas** (más común)
2. **La aplicación no está corriendo**
3. **Los puertos están ocupados**

## Solución Rápida

### Paso 1: Instalar Dependencias

```bash
cd /home/planetazuzu/curator
npm install
```

Esto puede tardar **2-5 minutos** la primera vez. Espera a que termine.

### Paso 2: Iniciar la Aplicación

```bash
npm run dev
```

O usa el script automático:
```bash
./iniciar.sh
```

### Paso 3: Verificar que Funciona

Deberías ver en la terminal algo como:

```
🚀 Curator server running on http://localhost:3002
📁 Data directory: ./data
🔐 Auth token: Configurado

VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:3003/
```

### Paso 4: Abrir en el Navegador

Abre: **http://localhost:3003**

## Verificación Paso a Paso

### 1. ¿Están instaladas las dependencias?

```bash
cd /home/planetazuzu/curator
ls node_modules
```

Si no existe `node_modules`, ejecuta `npm install`

### 2. ¿Está corriendo la aplicación?

```bash
lsof -i :3002
lsof -i :3003
```

Si no hay procesos, ejecuta `npm run dev`

### 3. ¿Hay errores en la consola?

Abre la consola del navegador (F12 → Console) y revisa errores.

### 4. ¿El backend responde?

```bash
curl http://localhost:3002/health
```

Deberías ver: `{"status":"ok",...}`

## Errores Comunes

### "Cannot find module"

**Solución**: Las dependencias no están instaladas
```bash
npm install
```

### "Port already in use"

**Solución**: Cambia los puertos en `.env`
```env
PORT=4000
VITE_PORT=4001
```

### "ECONNREFUSED"

**Solución**: El servidor no está corriendo
```bash
npm run dev
```

### La página carga pero está en blanco

**Solución**: Revisa la consola del navegador (F12)
- Puede haber errores de JavaScript
- Puede haber problemas con el proxy

## Comandos Útiles

```bash
# Ver qué está usando los puertos
lsof -i :3002
lsof -i :3003

# Matar procesos en esos puertos
lsof -ti :3002 | xargs kill -9
lsof -ti :3003 | xargs kill -9

# Ver logs en tiempo real
npm run dev

# Solo backend
npm run dev:server

# Solo frontend
npm run dev:client
```

## Si Nada Funciona

1. **Reinstala todo**:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   npm run dev
   ```

2. **Verifica Node.js**:
   ```bash
   node --version  # Debe ser 18+
   npm --version
   ```

3. **Revisa el archivo .env**:
   ```bash
   cat .env
   ```
   Debe tener al menos `AUTH_TOKEN=...`

4. **Revisa los logs**:
   Cuando ejecutas `npm run dev`, deberías ver los logs en la terminal.
   Si hay errores, cópialos y busca ayuda.

## Contacto/Logs

Si sigues teniendo problemas, revisa:
- Los logs en la terminal donde ejecutaste `npm run dev`
- La consola del navegador (F12 → Console)
- Los errores de npm install
