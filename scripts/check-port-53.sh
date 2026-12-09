#!/usr/bin/env bash
# Verifica si el puerto 53 (TCP/UDP) está libre en Linux (CachyOS / Arch / Ubuntu)
# antes de levantar el contenedor dnsmasq.

set -euo pipefail

echo "==> Verificando disponibilidad del puerto 53 (DNS)..."

if command -v ss >/dev/null 2>&1; then
  OCCUPIED="$(ss -tulpn 2>/dev/null | grep -E ':53[[:space:]]' || true)"
elif command -v netstat >/dev/null 2>&1; then
  OCCUPIED="$(netstat -tulpn 2>/dev/null | grep -E ':53[[:space:]]' || true)"
else
  echo "Error: no se encontró 'ss' ni 'netstat' en el sistema." >&2
  exit 1
fi

if [ -z "$OCCUPIED" ]; then
  echo "[OK] El puerto 53 está libre. Puedes iniciar dnsmasq con Docker Compose."
  exit 0
fi

echo "[AVISO] El puerto 53 está ocupado actualmente por:"
echo "$OCCUPIED"
echo ""

if echo "$OCCUPIED" | grep -qiE "systemd-resolve|127\.0\.0\.5[34]:53"; then
  cat <<'EOF'
Detectado: systemd-resolved está usando el puerto 53 (stub listener en 127.0.0.53:53).
Para liberarlo en CachyOS / Arch / Ubuntu sin perder DNS en el host:

  sudo mkdir -p /etc/systemd/resolved.conf.d
  printf "[Resolve]\nDNSStubListener=no\n" | sudo tee /etc/systemd/resolved.conf.d/99-disable-stub.conf
  sudo ln -sf /run/systemd/resolve/resolv.conf /etc/resolv.conf
  sudo systemctl restart systemd-resolved

Luego vuelve a ejecutar: ./scripts/check-port-53.sh
EOF
else
  echo "Detén o reconfigura el servicio que ocupa el puerto 53 antes de levantar dnsmasq."
fi

exit 1
