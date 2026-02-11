#!/usr/bin/env node
/**
 * Crea la estructura de directorios base del sistema.
 * Usa OPENCLAW_BASE_DIR o /opt/openclaw por defecto.
 */

const fs = require('fs');
const path = require('path');

const BASE = process.env.OPENCLAW_BASE_DIR || '/opt/openclaw';

const DIRS = [
  path.join(BASE, 'inbox', 'pending'),
  path.join(BASE, 'inbox', 'processing'),
  path.join(BASE, 'work', 'batches'),
  path.join(BASE, 'work', 'temp'),
  path.join(BASE, 'state', 'batches'),
  path.join(BASE, 'state', 'system'),
  path.join(BASE, 'state', 'metrics'),
  path.join(BASE, 'output', 'curated'),
  path.join(BASE, 'output', 'errors'),
  path.join(BASE, 'archive'),
  path.join(BASE, 'contracts', 'ingestors'),
];

console.log('Base directory:', BASE);
for (const dir of DIRS) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    console.log('  OK', dir);
  } catch (err) {
    console.error('  FAIL', dir, err.message);
    process.exitCode = 1;
  }
}
if (process.exitCode !== 1) {
  console.log('Done.');
}
