---
title: Despliegue, Precarga Offline y Operacion
tipo: guia
proyecto: Intranet Comunitaria Sumapaz
tags:
  - despliegue
  - operacion
  - linux
  - openwrt
---

# Guia de Despliegue, Precarga Offline y Operacion

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## 1. Portabilidad del Repositorio al Servidor Destino

Este repositorio contiene exclusivamente codigo fuente, configuraciones, scripts de verificacion y documentacion. No incluye imagenes Docker, librerias instaladas, bases de datos ni contenidos pesados (`./data/` esta excluido en `.gitignore`).

En el equipo destino (CachyOS / Arch Linux o cualquier distribucion Linux con Docker y Docker Compose):

```bash
git clone <URL_DEL_REPOSITORIO>
cd Intranet
cp .env.example .env
```

Editar `.env` para definir la IP estatica real del servidor (`SERVER_IP`) y el PIN de moderacion (`MODERATOR_PIN`).

## 2. Verificacion del Puerto 53 y Arranque del Stack

Antes de iniciar [[Dnsmasq]], verificar que el puerto 53 (TCP/UDP) no este ocupado por `systemd-resolved`:

```bash
./scripts/check-port-53.sh
```

Si el puerto esta libre, construir e iniciar todos los servicios:

```bash
docker compose up -d --build
```

## 3. Precarga de Contenidos (Con Conexion Temporal a Internet)

1. **Modelo de IA en [[Ollama]]:**
   ```bash
   ./scripts/pull-ollama-model.sh
   ```
2. **Enciclopedia en [[Kiwix]]:**
   Copiar los archivos `*.zim` en `./data/kiwix/`. El contenedor detectara los archivos automaticamente sin necesidad de reconstruir.
3. **Canales educativos en [[Kolibri]]:**
   Acceder a `http://aprende.vereda`, configurar la instancia local e importar los canales educativos requeridos.

## 4. Verificacion Tecnica

- Validar que [[Portal-Comunitario]] no tenga enlaces externos de Internet:
  ```bash
  ./scripts/check-offline.sh
  ```
- Ejecutar pruebas rapidas de contenedores, DNS local y virtual hosts HTTP de [[Nginx]]:
  ```bash
  ./scripts/test-stack.sh
  ```
- Validar sintaxis de Nginx dentro del contenedor:
  ```bash
  docker compose exec nginx nginx -t
  ```

## 5. Integracion con Router Comunitario (OpenWrt / Wi-Fi LAN)

1. Asignar reserva DHCP estatica al servidor coincidiendo con `SERVER_IP`.
2. Configurar la opcion DHCP `6,<SERVER_IP>` en la interfaz LAN para que todos los telefonos reciban a [[Dnsmasq]] como servidor DNS.
3. En modo laboratorio 100 % sin Internet, descomentar `address=/#/${SERVER_IP}` en `dnsmasq/dnsmasq.conf.template` y ejecutar `docker compose restart dnsmasq` para redirigir cualquier dominio hacia [[Nginx]] y de alli a `http://portal.vereda/`.
