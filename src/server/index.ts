/**
 * Servidor principal de la aplicación Curator
 * 
 * Punto de entrada del backend
 */

import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import batchRoutes from './routes/batches';
import memoryRoutes from './routes/memory';
import { authMiddleware } from './middleware/auth';
import { initializeCollections } from './qdrant/client';
import { processPendingBatches } from './pipeline/processor';

const PORT = process.env.PORT || 3001;
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Aplicar auth a rutas de memoria (OpenClaw necesita token)
app.use('/api/memory', authMiddleware);

// Rutas API (deben ir antes de servir archivos estáticos)
app.use('/api/batches', batchRoutes);
app.use('/api/memory', memoryRoutes);

// Servir archivos estáticos del frontend en producción (al final)
if (process.env.NODE_ENV === 'production') {
  const clientDistPath = path.join(__dirname, '../client');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    // Todas las rutas que no sean API sirven el index.html (SPA)
    app.get('*', (req, res) => {
      if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(clientDistPath, 'index.html'));
      }
    });
  }
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Inicializar directorios necesarios
const dirs = [
  process.env.DATA_DIR || './data',
  process.env.INBOX_DIR || './data/inbox',
  process.env.TEMP_DIR || './data/temp',
  process.env.ARCHIVE_DIR || './data/archive',
];

for (const dir of dirs) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Inicializar Qdrant al arrancar
initializeCollections().catch(err => {
  console.error('Error inicializando Qdrant:', err);
  console.warn('Continuando sin Qdrant...');
});

// Procesar batches pendientes periódicamente
setInterval(() => {
  processPendingBatches().catch(err => {
    console.error('Error procesando batches pendientes:', err);
  });
}, 30000); // Cada 30 segundos

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Curator server running on http://localhost:${PORT}`);
  console.log(`📁 Data directory: ${process.env.DATA_DIR || './data'}`);
  console.log(`🔐 Auth token: ${process.env.AUTH_TOKEN ? 'Configurado' : 'NO CONFIGURADO'}`);
});
