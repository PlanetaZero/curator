#!/bin/bash
# Script para crear un ZIP de prueba con conversations.json

echo "Creando ZIP de prueba..."

# Crear directorio temporal
mkdir -p test-export
cp example-conversations.json test-export/conversations.json

# Crear ZIP
zip -r test-export.zip test-export/

# Limpiar
rm -rf test-export

echo "✅ ZIP de prueba creado: test-export.zip"
echo "Puedes subirlo en http://localhost:3000"
