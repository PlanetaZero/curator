/**
 * Componente principal de la aplicación
 * 
 * UI mínima para subida de archivos y visualización de estado
 */

import React, { useState } from 'react';
import './App.css';

interface Batch {
  id: string;
  filename: string;
  status: 'pending' | 'processing' | 'curated' | 'indexed' | 'error';
  uploadedAt: string;
  processedAt?: string;
  curatedAt?: string;
  indexedAt?: string;
  error?: string;
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<Batch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.zip')) {
        setError('Solo se permiten archivos ZIP');
        return;
      }
      setFile(selectedFile);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Selecciona un archivo');
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/batches/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Error subiendo archivo');
      }

      setUploadResult(data.data);
      setFile(null);
      
      // Recargar lista de batches
      loadBatches();
    } catch (err: any) {
      setError(err.message || 'Error subiendo archivo');
    } finally {
      setUploading(false);
    }
  };

  const loadBatches = async () => {
    try {
      const response = await fetch('/api/batches');
      const data = await response.json();
      
      if (data.success) {
        setBatches(data.data);
      }
    } catch (err) {
      console.error('Error cargando batches:', err);
    }
  };

  React.useEffect(() => {
    loadBatches();
    // Recargar cada 5 segundos
    const interval = setInterval(loadBatches, 5000);
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: Batch['status']) => {
    switch (status) {
      case 'pending':
        return '#f59e0b';
      case 'processing':
        return '#3b82f6';
      case 'curated':
        return '#10b981';
      case 'indexed':
        return '#059669';
      case 'error':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Curator</h1>
        <p>Herramienta de curación de conversaciones y memoria</p>
      </header>

      <main className="main">
        <section className="upload-section">
          <h2>Subir archivo ZIP</h2>
          <div className="upload-form">
            <input
              type="file"
              accept=".zip"
              onChange={handleFileChange}
              disabled={uploading}
              className="file-input"
            />
            <button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="upload-button"
            >
              {uploading ? 'Subiendo...' : 'Subir'}
            </button>
          </div>
          {error && <div className="error">{error}</div>}
          {uploadResult && (
            <div className="success">
              Archivo subido: {uploadResult.filename} (ID: {uploadResult.id})
            </div>
          )}
        </section>

        <section className="batches-section">
          <h2>Batches recientes</h2>
          <div className="batches-list">
            {batches.length === 0 ? (
              <p className="empty">No hay batches aún</p>
            ) : (
              batches.map(batch => (
                <div key={batch.id} className="batch-card">
                  <div className="batch-header">
                    <span className="batch-filename">{batch.filename}</span>
                    <span
                      className="batch-status"
                      style={{ color: getStatusColor(batch.status) }}
                    >
                      {batch.status}
                    </span>
                  </div>
                  <div className="batch-info">
                    <div>ID: {batch.id}</div>
                    <div>Subido: {new Date(batch.uploadedAt).toLocaleString()}</div>
                    {batch.processedAt && (
                      <div>Procesado: {new Date(batch.processedAt).toLocaleString()}</div>
                    )}
                    {batch.error && (
                      <div className="batch-error">Error: {batch.error}</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
