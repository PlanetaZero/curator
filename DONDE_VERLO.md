# 👀 ¿Dónde Ver la Aplicación?

## 🌐 En el Navegador Web

Una vez que inicies la aplicación, podrás verla en:

### Frontend (Interfaz Web)
```
http://localhost:3003
```

### Backend (API)
```
http://localhost:3002
```

> **Nota**: Si estos puertos están ocupados, puedes cambiarlos en el archivo `.env`

## 🚀 Pasos para Verla

### Paso 1: Abrir Terminal

Abre una terminal en el directorio del proyecto:
```bash
cd /home/planetazuzu/curator
```

### Paso 2: Instalar (solo la primera vez)

```bash
npm install
```

### Paso 3: Configurar

```bash
cp .env.example .env
```

Edita el archivo `.env` y agrega:
```
AUTH_TOKEN=test-123
```

### Paso 4: Iniciar

```bash
npm run dev
```

Verás algo como:
```
🚀 Curator server running on http://localhost:3002
📁 Data directory: ./data
🔐 Auth token: Configurado

VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:3003/
```

### Paso 5: Abrir en el Navegador

Abre tu navegador y ve a:
```
http://localhost:3003
```

## 📍 Qué Verás

### En el Navegador (http://localhost:3000)

- **Título**: "Curator"
- **Sección de subida**: Botón para subir archivos ZIP
- **Lista de batches**: Muestra los archivos procesados
- **Estados**: pending → processing → curated → indexed

### En la Terminal

Verás los logs del procesamiento:
```
[UUID] Extrayendo ZIP...
[UUID] Parseando conversaciones...
[UUID] Curando conversaciones...
[UUID] Indexando en Qdrant...
[UUID] Procesamiento completado
```

## 🔍 Verificar que Está Funcionando

### 1. Health Check

Abre en el navegador o ejecuta:
```bash
curl http://localhost:3002/health
```

Deberías ver:
```json
{"status":"ok","timestamp":"2026-02-06T..."}
```

### 2. Ver la UI

Abre: **http://localhost:3003**

Deberías ver la interfaz con:
- Título "Curator"
- Formulario de subida de archivos
- Lista de batches (vacía al inicio)

### 3. Probar Subida

1. Crea un ZIP de prueba:
   ```bash
   ./test-zip.sh
   ```

2. En la UI, haz clic en "Elegir archivo"
3. Selecciona `test-export.zip`
4. Haz clic en "Subir"
5. Observa cómo aparece en la lista y cambia de estado

## 📂 Archivos del Proyecto

El código está en:
```
/home/planetazuzu/curator/
├── src/              ← Código fuente
├── data/             ← Datos (se crea al iniciar)
├── index.html        ← Página principal
└── package.json      ← Configuración
```

## 🐛 Si No Ves Nada

### El navegador muestra "No se puede conectar"

1. Verifica que el servidor esté corriendo:
   ```bash
   # Deberías ver procesos en los puertos 3002 y 3003
   lsof -i :3002
   lsof -i :3003
   ```
   
   Si los puertos están ocupados, cambia los puertos en `.env` (ver `CAMBIAR_PUERTOS.md`)

2. Verifica los logs en la terminal donde ejecutaste `npm run dev`

3. Revisa errores en la consola del navegador (F12 → Console)

### La página carga pero está en blanco

1. Abre la consola del navegador (F12)
2. Revisa si hay errores en la pestaña "Console"
3. Verifica que el proxy esté funcionando (pestaña "Network")

## ✅ Resumen Rápido

```bash
# 1. Ir al directorio
cd /home/planetazuzu/curator

# 2. Instalar (solo primera vez)
npm install

# 3. Configurar
cp .env.example .env
# Edita .env y agrega AUTH_TOKEN=test-123

# 4. Iniciar
npm run dev

# 5. Abrir en navegador
# http://localhost:3003
```

¡Eso es todo! 🎉
