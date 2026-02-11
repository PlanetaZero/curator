/**
 * Rutas para consulta de memoria
 * 
 * OpenClaw y otros sistemas pueden leer memoria aquí
 */

import { Router, Request, Response } from 'express';
import db from '../db';
import { ApiResponse, MemoryItem, CuratedItemType } from '../../shared/types';

const router = Router();

/**
 * GET /api/memory/items
 * Lista items de memoria con filtros opcionales
 */
router.get('/items', (req: Request, res: Response) => {
  try {
    const { type, status = 'active', limit = '100', offset = '0' } = req.query;

    let query = `
      SELECT 
        ci.id,
        ci.type,
        ci.content,
        ci.tags,
        ci.status,
        ci.confidence,
        ci.created_at,
        ci.source_message_ids,
        ci.turn_index,
        ci.batch_id,
        ci.conversation_id,
        ci.metadata
      FROM curated_items ci
      WHERE ci.status = ?
    `;

    const params: any[] = [status];

    if (type) {
      query += ' AND ci.type = ?';
      params.push(type);
    }

    query += ' ORDER BY ci.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit as string), parseInt(offset as string));

    const items = db.prepare(query).all(...params) as any[];

    const formatted: MemoryItem[] = items.map(item => ({
      id: item.id,
      type: item.type as CuratedItemType,
      content: item.content,
      source: {
        batchId: item.batch_id,
        conversationId: item.conversation_id,
        messageIds: JSON.parse(item.source_message_ids),
        turnIndex: item.turn_index || undefined,
      },
      createdAt: item.created_at,
      tags: JSON.parse(item.tags),
      status: item.status,
      metadata: item.metadata ? JSON.parse(item.metadata) : undefined,
    }));

    res.json({
      success: true,
      data: formatted,
    } as ApiResponse<MemoryItem[]>);
  } catch (error: any) {
    console.error('Error obteniendo items de memoria:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error obteniendo memoria',
    } as ApiResponse<null>);
  }
});

/**
 * GET /api/memory/stats
 * Obtiene estadísticas de memoria
 */
router.get('/stats', (req: Request, res: Response) => {
  try {
    const stats = db.prepare(`
      SELECT 
        type,
        status,
        COUNT(*) as count
      FROM curated_items
      GROUP BY type, status
    `).all() as any[];

    const formatted = stats.reduce((acc: any, row: any) => {
      if (!acc[row.type]) {
        acc[row.type] = {};
      }
      acc[row.type][row.status] = row.count;
      return acc;
    }, {});

    res.json({
      success: true,
      data: formatted,
    } as ApiResponse<any>);
  } catch (error: any) {
    console.error('Error obteniendo stats:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error obteniendo estadísticas',
    } as ApiResponse<null>);
  }
});

/**
 * GET /api/memory/items/:id
 * Obtiene un item específico de memoria
 */
router.get('/items/:id', (req: Request, res: Response) => {
  try {
    const itemId = req.params.id;
    
    const item = db.prepare(`
      SELECT * FROM curated_items WHERE id = ?
    `).get(itemId) as any;

    if (!item) {
      return res.status(404).json({
        success: false,
        error: 'Item no encontrado',
      } as ApiResponse<null>);
    }

    const formatted: MemoryItem = {
      id: item.id,
      type: item.type as CuratedItemType,
      content: item.content,
      source: {
        batchId: item.batch_id,
        conversationId: item.conversation_id,
        messageIds: JSON.parse(item.source_message_ids),
        turnIndex: item.turn_index || undefined,
      },
      createdAt: item.created_at,
      tags: JSON.parse(item.tags),
      status: item.status,
      metadata: item.metadata ? JSON.parse(item.metadata) : undefined,
    };

    res.json({
      success: true,
      data: formatted,
    } as ApiResponse<MemoryItem>);
  } catch (error: any) {
    console.error('Error obteniendo item:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error obteniendo item',
    } as ApiResponse<null>);
  }
});

export default router;
