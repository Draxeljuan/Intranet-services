---
title: Nginx - Proxy Inverso y Redireccion Cautiva
tipo: servicio
servicio: nginx
contenedor: intranet-nginx
capa: red
tags:
  - servicio
  - proxy-inverso
  - http
---

# Nginx — Proxy Inverso y Redireccion Cautiva

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`nginx` (imagen `nginx:alpine`) funciona como unico punto de entrada HTTP en el puerto `80` del servidor. Lee su configuracion desde `nginx/default.conf` y distribuye el trafico hacia los contenedores internos dentro de `intranet_net` segun la cabecera `Host`:

| Dominio (`server_name`) | Destino interno | Notas tecnicas |
| --- | --- | --- |
| `_` (`default_server`) | Redireccion `302` a `http://portal.vereda/` | Captura accesos por IP directa o dominios desconocidos |
| `portal.vereda`, `vereda` | `http://portal-comunitario:8000` | Portal hub, muro y chat comunitario |
| `aprende.vereda` | `http://kolibri:8080` | `client_max_body_size 200m`, `proxy_read_timeout 180s` |
| `wiki.vereda` | `http://kiwix:8080` | `proxy_read_timeout 120s` |
| `ia.vereda` | `http://portal-comunitario:8000` (`/` reescrito a `/ia`) | Interfaz ligera de IA con streaming (`proxy_buffering off`, timeout `300s`) |

Aspectos clave de resiliencia en `nginx/default.conf`:

- **Resolucion dinamica de upstreams:** cada bloque utiliza `resolver 127.0.0.11 valid=30s ipv6=off;` junto con variables `$upstream_*`. Esto evita que Nginx aborte el arranque si alguno de los servicios pesados (como Kolibri u Open WebUI) tarda en iniciar o esta detenido temporalmente.
- **Streaming para IA local:** el bloque de `ia.vereda` desactiva el buffering de respuesta (`proxy_buffering off`) y la cache (`proxy_cache off`) para entregar tokens en tiempo real desde la interfaz ligera de [[Portal-Comunitario]] conectada a [[Ollama]].

## Utilidad en la Intranet Comunitaria

Centraliza todos los servicios en el puerto estandar HTTP (`80`) para que el usuario rural nunca tenga que digitar puertos. Ademas, mediante el bloque `default_server`, garantiza que cualquier intento de acceso por IP directa o intercepcion de portal cautivo dirija al vecino inmediatamente al [[Portal-Comunitario]].

## Interaccion con la Intranet

- **Recibe trafico desde:** clientes Wi-Fi tras resolver nombres con [[Dnsmasq]].
- **Enruta trafico hacia:** [[Portal-Comunitario]], [[Kolibri]] y [[Kiwix]] a traves de la red interna `intranet_net`.
- **No expone directamente a [[Ollama]]:** el motor LLM permanece aislado y solo es consumido internamente por [[Portal-Comunitario]].

## Configuracion y Despliegue

- **Imagen:** `nginx:alpine`.
- **Archivo de configuracion:** `./nginx/default.conf` montado en `/etc/nginx/conf.d/default.conf:ro`.
- **Puertos expuestos:** `80:80`.
- **Limites de recursos:** `mem_limit: 128m`, `cpus: "0.50"`.
- **Validacion tras despliegue:** `docker compose exec nginx nginx -t`.
