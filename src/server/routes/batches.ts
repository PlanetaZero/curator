/**
 * Rutas para gestión de batches
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import db from '../db';
import { processBatch } from '../pipeline/processor';
import { Batch, ApiResponse, BatchStatusResponse } from '../../shared/types';

const router = Router();

const INBOX_DIR = process.env.INBOX_DIR || './data/inbox';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE_MB || '500') * 1024 * 1024; // MB a bytes

// Configurar multer para subida de archivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(INBOX_DIR)) {
      fs.mkdirSync(INBOX_DIR, { recursive: true });
    }
    cb(null, INBOX_DIR);
  },
  filename: (req, file, cb) => {
    const batchId = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `${batchId}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (req, file, cb) => {
    // Solo aceptar archivos ZIP
    if (file.mimetype === 'application/zip' || 
        file.mimetype === 'application/x-zip-compressed' ||
        path.extname(file.originalname).toLowerCase() === '.zip') {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos ZIP'));
    }
  },
});

/**
 * POST /api/batches/upload
 * Sube un archivo ZIP y crea un batch
 */
router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No se proporcionó archivo',
      } as ApiResponse<null>);
    }

    const batchId = path.parse(req.file.filename).name;
    const batch: Batch = {
      id: batchId,
      filename: req.file.filename,
      status: 'pending',
      uploadedAt: new Date().toISOString(),
    };

    // Guardar batch en DB
    db.prepare(`
      INSERT INTO batches (id, filename, status, uploaded_at)
      VALUES (?, ?, ?, ?)
    `).run(batch.id, batch.filename, batch.status, batch.uploadedAt);

    // Procesar en background (no esperar)
    processBatch(batchId).catch(err => {
      console.error(`Error procesando batch ${batchId}:`, err);
    });

    res.json({
      success: true,
      data: batch,
    } as ApiResponse<Batch>);
  } catch (error: any) {
    console.error('Error en upload:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error subiendo archivo',
    } as ApiResponse<null>);
  }
});

/**
 * GET /api/batches/:id/status
 * Obtiene el estado de un batch
 */
router.get('/:id/status', (req: Request, res: Response) => {
  try {
    const batchId = req.params.id;
    
    const batch = db.prepare('SELECT * FROM batches WHERE id = ?').get(batchId) as any;
    
    if (!batch) {
      return res.status(404).json({
        success: false,
        error: 'Batch no encontrado',
      } as ApiResponse<null>);
    }

    // Obtener estadísticas
    const conversations = db.prepare(`
      SELECT COUNT(*) as count FROM conversations WHERE batch_id = ?
    `).get(batchId) as any;

    const curatedItems = db.prepare(`
      SELECT COUNT(*) as count FROM curated_items WHERE batch_id = ?
    `).get(batchId) as any;

    const response: BatchStatusResponse = {
      batch: {
        id: batch.id,
        filename: batch.filename,
        status: batch.status,
        uploadedAt: batch.uploaded_at,
        processedAt: batch.processed_at,
        curatedAt: batch.curated_at,
        indexedAt: batch.indexed_at,
        error: batch.error,
        metadata: batch.metadata ? JSON.parse(batch.metadata) : undefined,
      },
      stats: {
        conversations: conversations?.count || 0,
        curatedItems: curatedItems?.count || 0,
        indexedItems: curatedItems?.count || 0, // Por ahora igual a curated
      },
    };

    res.json({
      success: true,
      data: response,
    } as ApiResponse<BatchStatusResponse>);
  } catch (error: any) {
    console.error('Error obteniendo status:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error obteniendo estado',
    } as ApiResponse<null>);
  }
});

/**
 * GET /api/batches
 * Lista todos los batches
 */
router.get('/', (req: Request, res: Response) => {
  try {
    const batches = db.prepare(`
      SELECT * FROM batches 
      ORDER BY uploaded_at DESC 
      LIMIT 100
    `).all() as any[];

    const formatted = batches.map(batch => ({
      id: batch.id,
      filename: batch.filename,
      status: batch.status,
      uploadedAt: batch.uploaded_at,
      processedAt: batch.processed_at,
      curatedAt: batch.curated_at,
      indexedAt: batch.indexed_at,
      error: batch.error,
      metadata: batch.metadata ? JSON.parse(batch.metadata) : undefined,
    }));

    res.json({
      success: true,
      data: formatted,
    } as ApiResponse<Batch[]>);
  } catch (error: any) {
    console.error('Error listando batches:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error listando batches',
    } as ApiResponse<null>);
  }
});

export default router;
