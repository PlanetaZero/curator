/**
 * Jerarquía de errores del sistema
 * 
 * Todos los errores del sistema extienden de AppError para
 * mantener trazabilidad y manejo consistente.
 */

/**
 * Error base de la aplicación
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Error de ingestor
 */
export class IngestorError extends AppError {
  constructor(
    message: string,
    public readonly ingestorName: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'INGESTOR_ERROR', { ingestorName, ...context });
  }
}

/**
 * Error de validación
 */
export class ValidationError extends AppError {
  constructor(
    message: string,
    public readonly field?: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'VALIDATION_ERROR', { field, ...context });
  }
}

/**
 * Error de estado
 */
export class StateError extends AppError {
  constructor(
    message: string,
    public readonly batchId?: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'STATE_ERROR', { batchId, ...context });
  }
}

/**
 * Error de sistema de archivos
 */
export class FileSystemError extends AppError {
  constructor(
    message: string,
    public readonly path?: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'FILESYSTEM_ERROR', { path, ...context });
  }
}

/**
 * Error de pipeline
 */
export class PipelineError extends AppError {
  constructor(
    message: string,
    public readonly stage: string,
    public readonly batchId: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'PIPELINE_ERROR', { stage, batchId, ...context });
  }
}
