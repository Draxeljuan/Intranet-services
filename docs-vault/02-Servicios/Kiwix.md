---
title: Kiwix - Enciclopedia y Biblioteca Digital Offline
tipo: servicio
servicio: kiwix
contenedor: intranet-kiwix
capa: aplicacion
tags:
  - servicio
  - enciclopedia
  - kiwix
  - zim
  - offline
---

# Kiwix — Enciclopedia y Biblioteca Digital Offline

Volver al [[00-Indice|Indice General]] | Ver [[01-Arquitectura-y-Red|Arquitectura de Red]].

## Funcionalidad Tecnica

`kiwix` (imagen `ghcr.io/kiwix/kiwix-serve:latest`) sirve colecciones de contenido web comprimido en formato `.zim` (como Wikipedia en espanol, Wikcionario, biblioteca medica offline o manuales tecnicos) mediante un servidor HTTP ultraligero en el puerto interno `8080`, con motor de busqueda de texto completo integrado.

### Manejo Seguro de Carpeta Vacia
Por defecto, `kiwix-serve` termina con error si no recibe al menos un archivo `.zim` valido, lo que provocaria un bucle infinito de reinicios (`CrashLoop`) cuando se despliega la infraestructura antes de copiar los contenidos. Para resolver esto, `docker-compose.yml` define un `entrypoint` en `/bin/sh` que:

1. Verifica cada 30 segundos si existe al menos un archivo que coincida con `/data/*.zim`.
2. Mientras la carpeta este vacia, registra un aviso claro en los logs y permanece en espera sin consumir CPU ni reiniciarse en bucle.
3. En cuanto detecta uno o mas archivos `.zim`, reemplaza el proceso (`exec`) ejecutando `kiwix-serve --port=8080 /data/*.zim`.

## Utilidad en la Intranet Comunitaria

Convierte al servidor local en una biblioteca de consulta instantanea para tareas escolares, agricultura, primeros auxilios y cultura general. Su consumo de RAM es muy reducido (tipicamente decenas de megabytes), lo que lo hace ideal para hardware reciclado y consultas simultaneas desde celulares de gama baja.

## Interaccion con la Intranet

- **Acceso desde el Portal:** enlazado desde la segunda tarjeta del [[Portal-Comunitario]] hacia `http://wiki.vereda`.
- **Enrutamiento por [[Nginx]]:** el virtual host `wiki.vereda` reenvia el trafico al puerto interno `8080` de `intranet-kiwix`. Mientras no existan archivos `.zim` en `./data/kiwix/`, Nginx devolvera `502 Bad Gateway` sin afectar a los demas servicios.
- **Resolucion DNS:** resuelto hacia `SERVER_IP` por [[Dnsmasq]].

## Configuracion y Despliegue

- **Imagen:** `ghcr.io/kiwix/kiwix-serve:latest`.
- **Volumen persistente:** `./data/kiwix:/data:ro` (montado en solo lectura para proteger la integridad de los archivos `.zim`).
- **Limites de recursos:** `mem_limit: 256m`, `cpus: "0.50"`.
- **Carga de contenidos:** copiar los archivos `*.zim` en `./data/kiwix/`. El contenedor los detectara automaticamente en el siguiente ciclo de 30 segundos (o de inmediato tras `docker compose restart kiwix`). Si posteriormente se agregan nuevos `.zim` mientras ya esta sirviendo, basta reiniciar el contenedor para incluirlos.
