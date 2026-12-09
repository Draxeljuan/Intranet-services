#!/usr/bin/env bash
# Pruebas rápidas (smoke tests) del stack de la intranet comunitaria offline.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DOMAIN_SUFFIX="vereda"
DNS_TARGET="127.0.0.1"

if [ -f "$ROOT_DIR/.env" ]; then
  ENV_DOMAIN="$(grep -E '^DOMAIN_SUFFIX=' "$ROOT_DIR/.env" | tail -n1 | cut -d'=' -f2- | tr -d '"' | tr -d "'" || true)"
  if [ -n "$ENV_DOMAIN" ]; then
    DOMAIN_SUFFIX="$ENV_DOMAIN"
  fi
  ENV_IP="$(grep -E '^SERVER_IP=' "$ROOT_DIR/.env" | tail -n1 | cut -d'=' -f2- | tr -d '"' | tr -d "'" || true)"
  if [ -n "$ENV_IP" ]; then
    DNS_TARGET="$ENV_IP"
  fi
fi

echo "==> 1. Estado de contenedores Docker Compose"
(cd "$ROOT_DIR" && docker compose ps)

echo ""
echo "==> 2. Prueba de resolución DNS local (${DNS_TARGET}:53)"
if command -v dig >/dev/null 2>&1; then
  for sub in portal aprende wiki ia; do
    ip="$(dig @"${DNS_TARGET}" +short "${sub}.${DOMAIN_SUFFIX}" | head -n1 || true)"
    echo "   ${sub}.${DOMAIN_SUFFIX} -> ${ip:-SIN RESPUESTA}"
  done
elif command -v nslookup >/dev/null 2>&1; then
  nslookup "portal.${DOMAIN_SUFFIX}" "${DNS_TARGET}" || true
else
  echo "   [INFO] Instala 'bind' (dig) o 'dnsutils' para probar DNS desde consola."
fi

echo ""
echo "==> 3. Prueba de Virtual Hosts HTTP en Nginx (puerto 80)"
if ! command -v curl >/dev/null 2>&1; then
  echo "Error: se requiere 'curl' para probar los endpoints HTTP." >&2
  exit 1
fi

check_http() {
  local label="$1"
  local host="$2"
  local path="$3"
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: ${host}" "http://127.0.0.1${path}" || echo "000")"
  printf "   %-34s -> HTTP %s\n" "${label} (${host}${path})" "$code"
}

check_http "Redirección cautiva (IP directa)" "127.0.0.1" "/"
check_http "Portal Hub" "portal.${DOMAIN_SUFFIX}" "/"
check_http "Muro y Chat" "portal.${DOMAIN_SUFFIX}" "/comunidad"
check_http "API Salud" "portal.${DOMAIN_SUFFIX}" "/api/health"
check_http "API Anuncios" "portal.${DOMAIN_SUFFIX}" "/api/anuncios"
check_http "Kolibri" "aprende.${DOMAIN_SUFFIX}" "/"
check_http "Kiwix" "wiki.${DOMAIN_SUFFIX}" "/"
check_http "Asistente IA Local" "ia.${DOMAIN_SUFFIX}" "/"
check_http "API Modelos IA" "ia.${DOMAIN_SUFFIX}" "/api/ia/models"

echo ""
echo "[INFO] Nota: Kiwix responderá 502 hasta que copies al menos un archivo *.zim en ./data/kiwix/."
