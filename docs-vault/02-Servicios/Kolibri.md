---
title: Kolibri - Plataforma Educativa Offline
tipo: servicio
servicio: kolibri
contenedor: intranet-kolibri
capa: aplicacion
tags:
  - servicio
  - educacion
  - kolibri
  - offline
---

# Kolibri — Plataforma Educativa Offline

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`kolibri` (imagen oficial `learningequality/kolibri:latest`) es una plataforma de gestion del aprendizaje (LMS) de codigo abierto disenada especificamente para operar en entornos sin conectividad a Internet. Ejecuta su servidor web interno en el puerto `8080` y almacena canales educativos, ejercicios interactivos, videos, documentos PDF y cuentas locales de estudiantes o docentes dentro de `/root/.kolibri`.

Una vez importados los canales educativos (como Khan Academy en espanol, guias de ciencias, matematicas o lectoescritura), toda la navegacion, reproduccion de multimedia y seguimiento de progreso ocurre localmente sin trafico saliente.

## Utilidad en la Intranet Comunitaria

Provee un aula virtual gratuita y accesible desde telefonos moviles o computadores escolares de la vereda. Permite que estudiantes y docentes de la escuela rural accedan a material curricular estructurado, practiquen ejercicios con retroalimentacion inmediata y consulten recursos multimedia sin depender de planes de datos.

## Interaccion con la Intranet

- **Acceso desde el Portal:** enlazado desde la primera tarjeta del [[Portal-Comunitario]] hacia `http://aprende.vereda`.
- **Enrutamiento por [[Nginx]]:** el virtual host `aprende.vereda` reenvia el trafico al puerto interno `8080` de `intranet-kolibri`, con `client_max_body_size 200m` y `proxy_read_timeout 180s` para soportar cargas e importaciones administrativas.
- **Resolucion DNS:** resuelto hacia `SERVER_IP` por [[Dnsmasq]].

## Configuracion y Despliegue

- **Imagen:** `learningequality/kolibri:latest`.
- **Volumen persistente:** `./data/kolibri:/root/.kolibri`.
- **Limites de recursos:** `mem_limit: 1g`, `cpus: "1.00"`.
- **Preparacion de contenidos:** antes de llevar el servidor a la vereda (o posteriormente mediante memoria USB), el administrador ingresa a `http://aprende.vereda`, completa el asistente inicial e importa los canales seleccionados. Todo el contenido descargado persiste en `./data/kolibri` y queda fuera del repositorio Git.
