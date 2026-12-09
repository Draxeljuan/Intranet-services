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

- `GET /ia` (`templates/ia.html` + `static/ia.js`): Interfaz web minimalista para el Asistente de IA Local (expuesta en `http://ia.vereda`). Se conecta directamente a [[Ollama]] mediante streaming NDJSON (`POST /api/ia/chat`), sin inyectar herramientas externas ni prompts ocultos extensos. El historial reside unicamente en la memoria del navegador del usuario y se descarta al cerrar la pestana o pulsar "Nueva conversacion", garantizando privacidad entre vecinos y ahorrando ~750 MB de RAM frente a Open WebUI.

### Endpoints API REST
- `GET /api/health`: Estado del servidor y hora local de Colombia (UTC-5).
- `GET /api/anuncios` y `POST /api/anuncios`: Consulta filtrada y creacion de anuncios.
- `DELETE /api/anuncios/{id}`: Eliminacion autenticada con `MODERATOR_PIN` (verificacion en tiempo constante con `hmac.compare_digest`).
- `GET /api/chat`, `POST /api/chat` y `DELETE /api/chat/{id}`: Lectura incremental, envio con poda automatica a 100 registros y moderacion del chat.
- `GET /api/ia/models` y `POST /api/ia/chat`: Listado de modelos locales en [[Ollama]] y puente de streaming directo sin persistencia en servidor.

### Base de Datos SQLite
- Archivo persistente: `/app/data/comunidad.db` (mapeado a `./data/portal`).
- Modo `PRAGMA journal_mode=WAL` para soportar lecturas y escrituras concurrentes sin bloqueos frecuentes.
- Precarga automatica: si la tabla `anuncios` esta vacia al arrancar, inserta 3 anuncios de ejemplo realistas (reunion de la JAC, horario de ruta veredal y trueque/venta de productos locales).

## Utilidad en la Intranet Comunitaria

Sirve como punto de bienvenida tras el portal cautivo y como herramienta directa de cohesion social para la vereda: centraliza el acceso a todos los servicios educativos y de IA, facilita la difusion de avisos de la Junta de Accion Comunal, horarios de transporte y trueque campesino, y habilita comunicacion local sin costo de datos moviles.

## Interaccion con la Intranet

- **Expuesto por [[Nginx]]:** atiende `portal.vereda`, `vereda` e `ia.vereda` en el puerto interno `8000`.
- **Consume a [[Ollama]]:** reenvia prompts limpios directamente a `http://ollama:11434/api/chat` con streaming en tiempo real.
- **Enlaza hacia los demas servicios:** construye dinamicamente las URLs de [[Kolibri]], [[Kiwix]] e `ia.vereda` a partir de la variable `DOMAIN_SUFFIX`.
- **Auditoria offline:** validado automaticamente por `./scripts/check-offline.sh` para garantizar cero referencias `http://` o `https://` a dominios externos en HTML, CSS y JS.

## Configuracion y Despliegue

- **Construccion local:** `build: ./portal-comunitario` (`python:3.12-slim`, 1 worker de Uvicorn para mantener el consumo por debajo de 100 MB RAM).
- **Variables de entorno:** `MODERATOR_PIN`, `DOMAIN_SUFFIX`, `DB_PATH`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`.
- **Volumen persistente:** `./data/portal:/app/data`.
- **Limites de recursos:** `mem_limit: 256m`, `cpus: "0.50"`.
