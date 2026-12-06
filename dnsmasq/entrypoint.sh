#!/bin/sh
set -eu

SERVER_IP="${SERVER_IP:-192.168.10.10}"
DOMAIN_SUFFIX="${DOMAIN_SUFFIX:-vereda}"

TEMPLATE="/etc/dnsmasq.conf.template"
TARGET="/etc/dnsmasq.conf"

if [ ! -f "$TEMPLATE" ]; then
  echo "[dnsmasq] Error: no se encontró la plantilla $TEMPLATE" >&2
  exit 1
fi

sed \
  -e "s|\${SERVER_IP}|${SERVER_IP}|g" \
  -e "s|\${DOMAIN_SUFFIX}|${DOMAIN_SUFFIX}|g" \
  "$TEMPLATE" > "$TARGET"

echo "[dnsmasq] Iniciando DNS local: *.${DOMAIN_SUFFIX} -> ${SERVER_IP}"
exec dnsmasq --keep-in-foreground --conf-file="$TARGET"
