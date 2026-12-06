---
title: Portal Comunitario - Hub, Muro y Chat Local
tipo: servicio
servicio: portal-comunitario
contenedor: intranet-portal
capa: aplicacion
tags:
  - servicio
  - fastapi
  - sqlite
  - offline
---

# Portal Comunitario — Hub Principal, Muro de Anuncios y Chat Local

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

Aplicacion web propia desarrollada en **Python (FastAPI + Uvicorn + Jinja2) + SQLite + HTML/CSS/JavaScript puro**, disenada bajo el principio estricto de cero dependencias externas en tiempo de ejecucion (sin CDNs, sin fuentes remotas, con iconos SVG en linea).

### Rutas Web
- `GET /` (`templates/index.html`): Pantalla principal (Portal Hub Comunitario). Muestra el encabezado institucional, un indicador en vivo del estado de la red local (mediante peticiones periodicas a `/api/health`) y cuatro tarjetas de acceso directo hacia `http://aprende.vereda`, `http://wiki.vereda`, `http://ia.vereda` y `/comunidad`.
- `GET /comunidad` (`templates/comunidad.html`): Interfaz con dos pestanas:
  - **Anuncios:** Tablon de avisos comunitarios sin registro ni correo electronico. Solicita solo alias, categoria (`JAC`, `Transporte`, `Trueque/Ventas`, `Escuela`, `Urgente`) y mensaje. Incluye filtro por categoria y eliminacion protegida mediante modal de `MODERATOR_PIN`.
  - **Chat Local:** Chat comunitario ligero basado en polling HTTP cada 3 segundos (`GET /api/chat?after_id=...`), disenado para tolerar conexiones Wi-Fi rurales intermitentes. Conserva automaticamente los ultimos 100 mensajes en SQLite y recuerda el alias en `localStorage`.

### Endpoints API REST
- `GET /api/health`: Estado del servidor y hora local de Colombia (UTC-5).
- `GET /api/anuncios` y `POST /api/anuncios`: Consulta filtrada y creacion de anuncios.
- `DELETE /api/anuncios/{id}`: Eliminacion autenticada con `MODERATOR_PIN` (verificacion en tiempo constante con `hmac.compare_digest`).
- `GET /api/chat`, `POST /api/chat` y `DELETE /api/chat/{id}`: Lectura incremental, envio con poda automatica a 100 registros y moderacion del chat.

### Base de Datos SQLite
- Archivo persistente: `/app/data/comunidad.db` (mapeado a `./data/portal`).
- Modo `PRAGMA journal_mode=WAL` para soportar lecturas y escrituras concurrentes sin bloqueos frecuentes.
- Precarga automatica: si la tabla `anuncios` esta vacia al arrancar, inserta 3 anuncios de ejemplo realistas (reunion de la JAC, horario de ruta veredal y trueque/venta de productos locales).

## Utilidad en la Intranet Comunitaria

Sirve como punto de bienvenida tras el portal cautivo y como herramienta directa de cohesion social para la vereda: centraliza el acceso a todos los servicios educativos y de IA, facilita la difusion de avisos de la Junta de Accion Comunal, horarios de transporte y trueque campesino, y habilita comunicacion local sin costo de datos moviles.

## Interaccion con la Intranet

- **Expuesto por [[Nginx]]:** atiende los dominios `portal.vereda` y `vereda` en el puerto interno `8000`.
- **Enlaza hacia los demas servicios:** construye dinamicamente las URLs de [[Kolibri]], [[Kiwix]] y [[Open-WebUI]] a partir de la variable `DOMAIN_SUFFIX`.
- **Auditoria offline:** validado automaticamente por `./scripts/check-offline.sh` para garantizar cero referencias `http://` o `https://` a dominios externos en HTML, CSS y JS.

## Configuracion y Despliegue

- **Construccion local:** `build: ./portal-comunitario` (`python:3.12-slim`, 1 worker de Uvicorn para mantener el consumo por debajo de 100 MB RAM).
- **Variables de entorno:** `MODERATOR_PIN`, `DOMAIN_SUFFIX`, `DB_PATH`.
- **Volumen persistente:** `./data/portal:/app/data`.
- **Limites de recursos:** `mem_limit: 256m`, `cpus: "0.50"`.
