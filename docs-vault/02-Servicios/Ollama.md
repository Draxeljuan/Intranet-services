---
title: Ollama - Motor de Inferencia LLM Local
tipo: servicio
servicio: ollama
contenedor: intranet-ollama
capa: ia
tags:
  - servicio
  - ia-local
  - ollama
  - llm
---

# Ollama — Motor de Inferencia LLM Local

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`ollama` (imagen oficial `ollama/ollama:latest`) ejecuta modelos de lenguaje de gran tamano (LLM) cuantizados directamente sobre CPU, exponiendo una API HTTP interna en el puerto `11434`.

Para operar de forma estable en el Perfil B (PC reciclado de 8 GB RAM, CPU Dual-Core sin GPU), el servicio restringe estrictamente su concurrencia y permanencia en memoria mediante variables de entorno:

- `OLLAMA_NUM_PARALLEL=1`: procesa una sola solicitud de inferencia a la vez, encolando las demas en lugar de saturar la CPU o duplicar el consumo de memoria KV-cache.
- `OLLAMA_MAX_LOADED_MODELS=1`: impide mantener multiples modelos cargados simultaneamente en RAM.
- `OLLAMA_KEEP_ALIVE=5m`: descarga el modelo de la memoria RAM tras 5 minutos de inactividad, liberando recursos para [[Kolibri]], [[Kiwix]] y el sistema operativo.
- `OLLAMA_CONTEXT_LENGTH=2048`: acota la ventana de contexto para evitar evaluaciones de prompt excesivamente lentas en CPU y reducir el uso de RAM del KV-cache.

## Utilidad en la Intranet Comunitaria

Proporciona el motor de inteligencia artificial completamente local y privado que responde consultas educativas, tecnicas, agricolas o de redaccion sin enviar datos a la nube ni requerir conexion a Internet.

## Interaccion con la Intranet

- **Aislamiento de red:** no expone puertos al host ni tiene virtual host directo en [[Nginx]]. Solo es accesible dentro de la red interna `intranet_net` en `http://ollama:11434`.
- **Consumido por [[Portal-Comunitario]]:** la interfaz ligera de IA (`ia.vereda`) se conecta directamente a `OLLAMA_BASE_URL=http://ollama:11434` enviando prompts limpios en streaming sin herramientas ocultas ni sobrecarga de RAM.

## Configuracion y Despliegue

- **Imagen:** `ollama/ollama:latest`.
- **Volumen persistente:** `./data/ollama:/root/.ollama`.
- **Limites de recursos:** `mem_limit: 2560m` (2.5 GB), `cpus: "${OLLAMA_CPUS:-2.00}"` (configurable en `.env`: `2.00` recomendado en PC reciclado Dual-Core para evitar *thread thrashing* con CFS quota; ampliable en equipos de prueba con mas nucleos).
- **Precarga de modelo ligero:** durante la fase de preparacion con Internet, ejecutar `./scripts/pull-ollama-model.sh` para descargar el modelo por defecto (`qwen2.5:1.5b`, configurable en `.env` mediante `OLLAMA_MODEL`). Modelos en el rango de 1B a 1.5B parametros cuantizados en Q4 ocupan alrededor de 1 GB en disco y RAM, manteniendo tiempos de respuesta viables en CPU Dual-Core.
