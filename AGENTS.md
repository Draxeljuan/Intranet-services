# AGENTS.md — Intranet Comunitaria Offline (Sumapaz / Red Fusa Libre)

## Contexto del Proyecto
Este repositorio contiene el prototipo de servicios de intranet local 100 % offline para la monografía de grado en Ingeniería de Sistemas y Computación (Universidad de Cundinamarca, sede Fusagasugá, semillero Red Fusa Libre):
**"Despliegue de una red inalámbrica comunitaria con servicios de intranet local en una vereda priorizada del Sumapaz"**.

El proyecto opera bajo una restricción estricta de presupuesto $0 para hardware nuevo, utilizando equipos reutilizados (routers con firmware libre tipo OpenWrt/OpenNDS y un servidor reciclado de bajos recursos).

## Reglas Técnicas Estrictas (NO VIOLAR)
1. **100 % OFFLINE (Cero dependencias externas en tiempo de ejecución):**
   - PROHIBIDO usar CDNs (nada de Tailwind CDN, Bootstrap CDN, Google Fonts, FontAwesome remoto ni scripts externos).
   - Todo el CSS, JavaScript e íconos (usar SVG en línea o locales) debe servirse desde el propio contenedor. Si queda un enlace externo, la interfaz se congelará en dispositivos sin Internet.
2. **Optimización para Hardware Reciclado (Simulación Perfil B: 8 GB RAM / Dual-Core / HDD):**
   - Mantener la aplicación propia ultraligera (< 100 MB RAM): Python (FastAPI o Flask) + SQLite + HTML/CSS/JS nativo (sin frameworks pesados ni bases de datos externas).
   - Todos los servicios en `docker-compose.yml` deben incluir límites explícitos de memoria (`mem_limit` / `deploy.resources.limits`) para evitar colapsos por concurrencia.
   - En Ollama, limitar concurrencia (`OLLAMA_NUM_PARALLEL=1`, `OLLAMA_MAX_LOADED_MODELS=1`) para no saturar CPU/RAM en equipos sin GPU.
3. **Acceso sin IPs ni Puertos (DNS Local + Proxy Inverso):**
   - Todos los servicios se exponen únicamente a través de Nginx en el puerto `80` usando dominios amigables (`.vereda`), resueltos por un contenedor de `dnsmasq`.
   - Ningún servicio de aplicación debe exigir al usuario escribir puertos en el navegador.
4. **Usabilidad Rural (Mobile-First, Cero Fricción):**
   - Diseñar interfaces limpias, botones grandes, alto contraste y carga rápida para teléfonos Android de gama baja.
   - Sin registro por correo ni contraseñas complejas para los vecinos; usar solo alias/nombre en el tablón y chat comunitario, con un PIN sencillo de moderación para eliminar mensajes.
5. **Control de Versiones (Git):**
   - Mantener `.gitignore` estricto para excluir `./data/` (modelos LLM, archivos `.zim`, canales de Kolibri y bases de datos SQLite en producción).
