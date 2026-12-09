---
title: Open WebUI - Interfaz Web para el Asistente de IA Local
tipo: servicio
servicio: open-webui
contenedor: intranet-open-webui
capa: ia
tags:
  - servicio
  - ia-local
  - open-webui
  - websockets
---

# Open WebUI — Interfaz Web para el Asistente de IA Local

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`open-webui` (imagen `ghcr.io/open-webui/open-webui:main`) ofrece una interfaz de chat web moderna y adaptable a dispositivos moviles conectada exclusivamente al motor [[Ollama]]. Escucha internamente en el puerto `8080` y almacena su configuracion e historial en `/app/backend/data`.

### Endurecimiento para Operacion 100 % Offline y Rural
El servicio se configura con variables especificas para eliminar llamadas externas y reducir friccion de acceso:

- `OLLAMA_BASE_URL=http://ollama:11434`: conexion directa al motor local dentro de `intranet_net`.
- `WEBUI_AUTH=false` y `ENABLE_SIGNUP=true`: acceso simplificado sin barreras de registro por correo electronico para demostraciones y uso comunitario rural.
- `OFFLINE_MODE=true` y `HF_HUB_OFFLINE=1`: bloquea descargas automaticas de modelos de embeddings o recursos desde Hugging Face / Internet.
- `ENABLE_PERSISTENT_CONFIG=false`: garantiza que las variables de entorno definidas en `docker-compose.yml` prevalezcan siempre al reiniciar el contenedor.
- `ENABLE_TITLE_GENERATION=false`, `ENABLE_TAGS_GENERATION=false`, `ENABLE_FOLLOW_UP_GENERATION=false`, `ENABLE_AUTOCOMPLETE_GENERATION=false`, `ENABLE_SEARCH_QUERY_GENERATION=false`, `ENABLE_RETRIEVAL_QUERY_GENERATION=false`: desactiva las llamadas automaticas en segundo plano al LLM para no bloquear la cola unica (`OLLAMA_NUM_PARALLEL=1`) de [[Ollama]].
- `ENABLE_OPENAI_API=false`, `ENABLE_COMMUNITY_SHARING=false`, `ENABLE_VERSION_UPDATE_CHECK=false`, `DO_NOT_TRACK=true`, `SCARF_NO_ANALYTICS=true`, `ANONYMIZED_TELEMETRY=false`: suprime telemetria, verificaciones de actualizaciones y conectores de APIs externas que causarian demoras o errores sin Internet.

### Consideracion Operativa en Equipos Compartidos
Al operar con `WEBUI_AUTH=false`, todos los usuarios comparten la misma sesion e historial de conversaciones en la barra lateral. Para preservar privacidad comunitaria se puede utilizar el modo de chat temporal de la interfaz o vaciar periodicamente el historial; asimismo, en hardware con menos de 8 GB de RAM, sustituir Open WebUI (~750 MB RAM) por una vista de chat minima integrada en [[Portal-Comunitario]] constituye una via de optimizacion futura.

## Utilidad en la Intranet Comunitaria

Brinda a estudiantes, docentes y vecinos una experiencia familiar de asistente conversacional desde el navegador de su telefono celular, ocultando la complejidad tecnica de [[Ollama]] y permitiendo hacer preguntas de forma natural sin depender de servicios comerciales en la nube.

## Interaccion con la Intranet

- **Acceso desde el Portal:** enlazado desde la tercera tarjeta del [[Portal-Comunitario]] hacia `http://ia.vereda`.
- **Enrutamiento por [[Nginx]]:** el virtual host `ia.vereda` reenvia trafico HTTP y WebSockets (`Upgrade` y `Connection`) al puerto `8080`, con `proxy_buffering off` y `proxy_read_timeout 300s` para soportar generacion progresiva de respuestas lentas en CPU sin GPU.
- **Dependencia de [[Ollama]]:** definido con `depends_on: [ollama]` en `docker-compose.yml`.
- **Resolucion DNS:** resuelto hacia `SERVER_IP` por [[Dnsmasq]].

## Configuracion y Despliegue

- **Imagen:** `ghcr.io/open-webui/open-webui:main`.
- **Volumen persistente:** `./data/open-webui:/app/backend/data`.
- **Limites de recursos:** `mem_limit: 1g`, `cpus: "1.00"`.
- **Requisito operativo:** requiere que al menos un modelo haya sido descargado previamente en [[Ollama]] mediante `./scripts/pull-ollama-model.sh` para poder responder preguntas.
