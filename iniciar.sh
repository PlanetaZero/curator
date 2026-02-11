#!/bin/bash
# Script para iniciar la aplicación Curator

cd "$(dirname "$0")"

echo "🔍 Verificando dependencias..."
if [ ! -d "node_modules" ]; then
    echo "📦 Instalando dependencias (esto puede tardar unos minutos)..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Error instalando dependencias"
        exit 1
    fi
    echo "✅ Dependencias instaladas"
else
    echo "✅ Dependencias ya instaladas"
fi

echo ""
echo "🚀 Iniciando aplicación..."
echo "📱 Frontend: http://localhost:3003"
echo "🔌 Backend:  http://localhost:3002"
echo ""
echo "Presiona Ctrl+C para detener"
echo ""

npm run dev
