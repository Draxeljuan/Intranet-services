#!/usr/bin/env bash
# Descarga un modelo LLM ligero dentro del contenedor Ollama (ejecutar mientras
# el servidor tenga conexión temporal a Internet en fase de preparación).

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEFAULT_MODEL="qwen2.5:1.5b"

if [ -f "$ROOT_DIR/.env" ]; then
  # Cargar OLLAMA_MODEL si está definido en .env
  ENV_MODEL="$(grep -E '^OLLAMA_MODEL=' "$ROOT_DIR/.env" | tail -n1 | cut -d'=' -f2- | tr -d '"' | tr -d "'" || true)"
  if [ -n "$ENV_MODEL" ]; then
    DEFAULT_MODEL="$ENV_MODEL"
  fi
fi

MODEL="${1:-$DEFAULT_MODEL}"

echo "==> Verificando contenedor intranet-ollama..."
if ! docker ps --format '{{.Names}}' | grep -qx 'intranet-ollama'; then
  echo "Error: el contenedor 'intranet-ollama' no está en ejecución." >&2
  echo "Inícialo primero con: docker compose up -d ollama" >&2
  exit 1
fi

echo "==> Descargando modelo ligero '$MODEL' en Ollama (esto se guarda en ./data/ollama)..."
docker exec -it intranet-ollama ollama pull "$MODEL"

echo ""
echo "==> Modelos disponibles localmente en Ollama:"
docker exec intranet-ollama ollama list
echo "[OK] Modelo listo para operar 100 % offline."
