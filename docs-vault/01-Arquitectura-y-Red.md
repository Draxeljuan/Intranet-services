---
title: Arquitectura de Red y Presupuesto de Hardware
tipo: arquitectura
proyecto: Intranet Comunitaria Sumapaz
tags:
  - arquitectura
  - red
  - docker
  - hardware-reciclado
---

# Arquitectura de Red y Presupuesto de Hardware

Volver al [[00-Indice|Indice General]].

## Topologia Logica de Trafico

Todos los contenedores operan aislados dentro de la red bridge interna `intranet_net` definida en `docker-compose.yml`. Unicamente dos servicios exponen puertos hacia la red fisica (LAN) del servidor:

- [[Dnsmasq]] en los puertos `53/udp` y `53/tcp` para resolver nombres locales.
- [[Nginx]] en el puerto `80/tcp` como unico punto de entrada HTTP.

Ningun servicio de aplicacion (`portal-comunitario`, `kolibri`, `kiwix`, `ollama`, `open-webui`) expone puertos directamente al host.

```mermaid
flowchart LR
    U[Dispositivo Vecino - Android/PC] -->|DNS UDP/TCP 53| DNS[Dnsmasq]
    DNS -->|Resuelve *.vereda -> SERVER_IP| U
    U -->|HTTP Puerto 80| NGX[Nginx Proxy Inverso]
    NGX -->|portal.vereda| PORTAL[Portal Comunitario :8000]
    NGX -->|aprende.vereda| KOL[Kolibri :8080]
    NGX -->|wiki.vereda| KIW[Kiwix :8080]
    NGX -->|ia.vereda + WebSockets| WEBUI[Open WebUI :8080]
    WEBUI -->|API REST interna :11434| OLL[Ollama :11434]
```

## Flujo de Conexion de un Usuario Rural

1. El usuario se conecta a la red Wi-Fi comunitaria del router (OpenWrt o router comercial).
2. El servidor DHCP del router entrega una direccion IP al dispositivo y anuncia la IP fija del servidor (`SERVER_IP`) como servidor DNS primario.
3. Si el router cuenta con portal cautivo (por ejemplo OpenNDS) o si el usuario intenta abrir cualquier direccion HTTP, la peticion llega al puerto 80 de [[Nginx]].
4. [[Nginx]] evalua la cabecera `Host`:
   - Si coincide con un virtual host configurado (`portal.vereda`, `aprende.vereda`, `wiki.vereda`, `ia.vereda`), reenvia la peticion al contenedor correspondiente dentro de `intranet_net`.
   - Si no coincide (por ejemplo, acceso por IP directa o captura cautiva), el bloque `default_server` responde `302 Found` hacia `http://portal.vereda/`.

## Distribucion de Recursos (Perfil B: 8 GB RAM / Dual-Core / HDD)

Para evitar que un pico de concurrencia o la inferencia de IA agote la memoria del sistema operativo Linux (provocando terminaciones abruptas por OOM Killer), cada servicio tiene un techo explicito en `docker-compose.yml`:

| Servicio | Contenedor | Limite RAM (`mem_limit`) | Limite CPU (`cpus`) | Puerto Interno |
| --- | --- | --- | --- | --- |
| [[Portal-Comunitario]] | `intranet-portal` | 256m | 0.50 | 8000 |
| [[Kolibri]] | `intranet-kolibri` | 1g | 1.00 | 8080 |
| [[Kiwix]] | `intranet-kiwix` | 256m | 0.50 | 8080 |
| [[Ollama]] | `intranet-ollama` | 2560m | 2.00 (`OLLAMA_CPUS`) | 11434 |
| [[Open-WebUI]] | `intranet-open-webui` | 1g | 1.00 | 8080 |
| [[Nginx]] | `intranet-nginx` | 128m | 0.50 | 80 |
| [[Dnsmasq]] | `intranet-dnsmasq` | 64m | 0.25 | 53 |

La suma maxima teorica es de **5312 MB (~5.2 GB)**, reservando aproximadamente **2.8 GB** para el kernel Linux, buffers de disco HDD y el demonio de Docker.

## Persistencia y Separacion del Repositorio

Todos los datos generados o descargados en produccion residen en `./data/`:

- `./data/portal`: Base de datos SQLite `comunidad.db`.
- `./data/kolibri`: Canales educativos, videos y base de datos de Kolibri.
- `./data/kiwix`: Archivos enciclopedicos `*.zim`.
- `./data/ollama`: Pesos de los modelos LLM descargados.
- `./data/open-webui`: Configuracion e historial local de Open WebUI.

La carpeta `./data/` esta excluida en `.gitignore` para mantener el repositorio Git liviano y portable entre equipos.
