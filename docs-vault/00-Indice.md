---
title: Indice General - Intranet Comunitaria Offline
tipo: moc
proyecto: Intranet Comunitaria Sumapaz
tags:
  - intranet
  - sumapaz
  - red-fusa-libre
  - indice
---

# Intranet Comunitaria Offline — Sumapaz (Red Fusa Libre)

Este vault documenta la arquitectura tecnica, el funcionamiento interno, la utilidad comunitaria y el despliegue de cada servicio que compone el prototipo de intranet local 100 % offline para la vereda priorizada del Sumapaz.

## Vision General y Arquitectura

- [[01-Arquitectura-y-Red|Arquitectura de Red, DNS, Proxy Inverso y Presupuesto de Hardware]]
- [[03-Despliegue-y-Operacion|Guia de Despliegue, Precarga Offline y Operacion]]

## Catalogo de Servicios

### Capa de Acceso y Resolucion Local
- [[Dnsmasq|Dnsmasq — Resolucion DNS Local (.vereda)]]
- [[Nginx|Nginx — Proxy Inverso y Redireccion Cautiva]]

### Servicios Comunitarios y Educativos
- [[Portal-Comunitario|Portal Comunitario — Hub Principal, Muro de Anuncios y Chat Local]]
- [[Kolibri|Kolibri — Plataforma Educativa Offline]]
- [[Kiwix|Kiwix — Enciclopedia y Biblioteca Digital Offline]]

### Capa de Inteligencia Artificial Local
- [[Ollama|Ollama — Motor de Inferencia LLM Local]]
- Interfaz web ligera de IA (integrada en [[Portal-Comunitario]] y expuesta en `http://ia.vereda`)

## Restricciones de Diseno del Proyecto

1. Operacion 100 % offline en tiempo de ejecucion, sin dependencias de CDNs, fuentes externas ni telemetria hacia Internet.
2. Ejecucion sobre hardware reciclado (Perfil B: 8 GB RAM, CPU Dual-Core, disco HDD, sin GPU) con limites explicitos de memoria y CPU por contenedor.
3. Acceso sin direcciones IP ni puertos desde dispositivos moviles rurales, mediante dominios locales `.vereda` en el puerto 80.
4. Persistencia de datos desacoplada del codigo fuente bajo `./data/`, excluida del control de versiones.
