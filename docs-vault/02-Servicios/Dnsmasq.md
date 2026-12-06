---
title: Dnsmasq - Resolucion DNS Local
tipo: servicio
servicio: dnsmasq
contenedor: intranet-dnsmasq
capa: red
tags:
  - servicio
  - dns
  - red-local
---

# Dnsmasq — Resolucion DNS Local (.vereda)

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`dnsmasq` actua como servidor DNS autonomo para toda la red local comunitaria. Se construye sobre una imagen minimalista `alpine:3.20` (`dnsmasq/Dockerfile`) e inyecta dinamicamente las variables de entorno `SERVER_IP` y `DOMAIN_SUFFIX` al iniciar mediante `dnsmasq/entrypoint.sh` a partir de la plantilla `dnsmasq/dnsmasq.conf.template`.

Caracteristicas tecnicas configuradas:

- `no-resolv` y `no-hosts`: impide que el servicio intente consultar servidores DNS externos de Internet o archivos locales del contenedor, evitando bloqueos por timeout en entornos 100 % offline.
- `address=/${DOMAIN_SUFFIX}/${SERVER_IP}`: resuelve cualquier consulta dirigida al sufijo local (por ejemplo `portal.vereda`, `aprende.vereda`, `wiki.vereda`, `ia.vereda`) hacia la direccion IP fija del servidor.
- `cache-size=1000`, `domain-needed` y `bogus-priv`: reduce la latencia de consultas repetidas desde telefonos Android y evita reenvios innecesarios.
- Modo laboratorio aislado opcional: la plantilla incluye comentada la directiva `address=/#/${SERVER_IP}`, que al descomentarse captura absolutamente cualquier dominio hacia el servidor local para pruebas sin salida a Internet.

## Utilidad en la Intranet Comunitaria

Elimina la necesidad de que los habitantes de la vereda memoricen o escriban direcciones IP numericas o numeros de puerto (como `192.168.10.10:8080`). Permite ofrecer nombres cortos, en espanol y faciles de recordar (`portal.vereda`, `aprende.vereda`, `wiki.vereda`, `ia.vereda`).

## Interaccion con la Intranet

- **Con el Router Wi-Fi (DHCP):** el router anuncia `SERVER_IP` como servidor DNS primario (opcion DHCP `6` en OpenWrt). Los dispositivos clientes consultan a `intranet-dnsmasq` en el puerto `53/udp` y `53/tcp`.
- **Con [[Nginx]]:** una vez `dnsmasq` responde con `SERVER_IP`, el navegador del cliente abre la conexion HTTP al puerto 80 de [[Nginx]] enviando el nombre de dominio en la cabecera `Host`, lo que permite el enrutamiento por virtual hosts.

## Configuracion y Despliegue

- **Archivos fuente:** `dnsmasq/Dockerfile`, `dnsmasq/entrypoint.sh`, `dnsmasq/dnsmasq.conf.template`.
- **Puertos expuestos:** `53:53/udp` y `53:53/tcp`.
- **Limites de recursos:** `mem_limit: 64m`, `cpus: "0.25"`, capacidad `NET_ADMIN`.
- **Requisito previo en Linux (CachyOS/Arch/Ubuntu):** el puerto 53 del host debe estar libre. Si `systemd-resolved` mantiene el stub listener en `127.0.0.53:53`, se debe verificar y liberar siguiendo `./scripts/check-port-53.sh` (ver [[03-Despliegue-y-Operacion]]).
- **Actualizacion sin reconstruir imagen:** `dnsmasq.conf.template` se monta como volumen de solo lectura, por lo que cualquier cambio (como activar el wildcard `#`) solo requiere `docker compose restart dnsmasq`.
