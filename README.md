# Intranet Comunitaria Offline — Sumapaz (Red Fusa Libre)

Prototipo desplegable con Docker Compose de una intranet comunitaria **100 % offline** diseñada para hardware reciclado (**Perfil B: 8 GB RAM / CPU Dual-Core / HDD, sin GPU**), en el marco de la monografía de Ingeniería de Sistemas y Computación (Universidad de Cundinamarca, sede Fusagasugá — Semillero Red Fusa Libre).

## Servicios incluidos

Todos los servicios se exponen únicamente por el **puerto 80** mediante Nginx y nombres amigables `.vereda` resueltos por Dnsmasq (sin exigir IPs ni puertos a los vecinos):

| Servicio | Dominio local | Contenedor | Límite RAM | Datos persistentes |
| --- | --- | --- | --- | --- |
| Portal Hub + Muro y Chat Veredal | `http://portal.vereda` | `intranet-portal` | `256m` | `./data/portal` (SQLite) |
| Aprender (Kolibri) | `http://aprende.vereda` | `intranet-kolibri` | `1g` | `./data/kolibri` |
| Enciclopedia (Kiwix) | `http://wiki.vereda` | `intranet-kiwix` | `256m` | `./data/kiwix` (`*.zim`) |
| Asistente IA Local (Open WebUI) | `http://ia.vereda` | `intranet-open-webui` | `1g` | `./data/open-webui` |
| Motor LLM Local (Ollama) | *(interno)* `ollama:11434` | `intranet-ollama` | `2560m` | `./data/ollama` |
| Proxy Inverso (Nginx) | Puerto `80` | `intranet-nginx` | `128m` | — |
| DNS Local (Dnsmasq) | Puerto `53/udp` y `53/tcp` | `intranet-dnsmasq` | `64m` | — |

> Cualquier acceso HTTP por IP directa o dominio no configurado redirige automáticamente (`302`) a `http://portal.vereda/` para simular la llegada al portal cautivo.

---

## 1. Requisitos previos en CachyOS / Arch Linux

Instala Docker y el plugin Docker Compose si aún no los tienes:

```bash
sudo pacman -S --needed docker docker-compose
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Cierra e inicia sesión nuevamente (o ejecuta `newgrp docker`) para usar `docker` sin `sudo`.

---

## 2. Configuración inicial

1. Copia el archivo de variables de entorno y ajusta la IP fija del servidor en tu LAN y el PIN de moderación:

```bash
cp .env.example .env
nano .env
```

Variables principales en `.env`:

```env
SERVER_IP=192.168.10.10
MODERATOR_PIN=1234
DOMAIN_SUFFIX=vereda
OLLAMA_MODEL=qwen2.5:1.5b
```

2. Verifica que el puerto `53` esté libre para `dnsmasq`:

```bash
./scripts/check-port-53.sh
```

Si `systemd-resolved` ocupa el puerto 53 en CachyOS/Linux, el script mostrará los comandos exactos para desactivar únicamente el *stub listener*:

```bash
sudo mkdir -p /etc/systemd/resolved.conf.d
printf "[Resolve]\nDNSStubListener=no\n" | sudo tee /etc/systemd/resolved.conf.d/99-disable-stub.conf
sudo ln -sf /run/systemd/resolve/resolv.conf /etc/resolv.conf
sudo systemctl restart systemd-resolved
```

---

## 3. Despliegue del stack

Levanta todos los contenedores:

```bash
docker compose up -d --build
```

Verifica el estado y los virtual hosts:

```bash
./scripts/test-stack.sh
```

---

## 4. Precarga de contenidos offline (en fase de preparación con Internet)

Antes de desconectar el servidor de Internet para llevarlo a la vereda:

1. **Modelo de IA local (Ollama):**
   Descarga un modelo ligero recomendado para CPU sin GPU (`qwen2.5:1.5b` o `llama3.2:1b`):
   ```bash
   ./scripts/pull-ollama-model.sh
   # O especificar otro modelo:
   ./scripts/pull-ollama-model.sh llama3.2:1b
   ```

2. **Enciclopedia offline (Kiwix):**
   Copia uno o más archivos `.zim` (por ejemplo Wikipedia en español reducida o biblioteca médica) en `./data/kiwix/`:
   ```bash
   mkdir -p ./data/kiwix
   cp /ruta/a/wikipedia_es_*.zim ./data/kiwix/
   ```
   Si la carpeta está vacía al arrancar, el contenedor `intranet-kiwix` queda en espera limpia (sin entrar en bucle de reinicios) y comienza a servir automáticamente en cuanto detecte archivos `*.zim` (o tras `docker compose restart kiwix`).

3. **Contenidos educativos (Kolibri):**
   Ingresa a `http://aprende.vereda`, completa el asistente inicial de administración e importa los canales educativos desde Internet o desde una memoria USB. Todo se guarda en `./data/kolibri/`.

---

## 5. Configuración del router Wi-Fi (OpenWrt / router comunitario)

Para que cualquier teléfono o portátil conectado al Wi-Fi acceda sin escribir IPs ni puertos:

1. **IP estática para el servidor:**
   Asigna en el router una reserva DHCP fija para la MAC del servidor (por ejemplo `192.168.10.10`, igual a `SERVER_IP` en `.env`).
2. **Anunciar el DNS local por DHCP:**
   - En **OpenWrt (LuCI):** *Network → Interfaces → LAN → Edit → DHCP Server → Advanced Settings → DHCP-Options* y agrega:
     ```text
     6,192.168.10.10
     ```
   - En routers comerciales: en la sección *LAN / DHCP*, configura **Primary DNS** con `192.168.10.10` y deja el DNS secundario vacío (o igual a `192.168.10.10`).
3. **Portal cautivo (OpenNDS, opcional):**
   Configura la página de aterrizaje/redirección hacia `http://portal.vereda/`.
4. **Modo laboratorio 100 % sin Internet (capturar cualquier dominio):**
   Edita `dnsmasq/dnsmasq.conf.template`, descomenta la línea:
   ```text
   address=/#/${SERVER_IP}
   ```
   y reinicia el DNS:
   ```bash
   docker compose restart dnsmasq
   ```

---

## 6. Verificación de cumplimiento 100 % offline

Para auditar que la mini app `portal-comunitario/` no contenga enlaces externos (CDNs, fuentes o scripts remotos):

```bash
./scripts/check-offline.sh
```

## Estructura del repositorio

```text
.
├── AGENTS.md
├── .env.example
├── .gitignore
├── README.md
├── docker-compose.yml
├── dnsmasq/
│   ├── Dockerfile
│   ├── dnsmasq.conf.template
│   └── entrypoint.sh
├── nginx/
│   └── default.conf
├── portal-comunitario/
│   ├── Dockerfile
│   ├── app.py
│   ├── requirements.txt
│   ├── static/
│   │   ├── app.js
│   │   └── styles.css
│   └── templates/
│       ├── comunidad.html
│       └── index.html
└── scripts/
    ├── check-offline.sh
    ├── check-port-53.sh
    ├── pull-ollama-model.sh
    └── test-stack.sh
```
