#!/usr/bin/env bash
# Verifica que ningún archivo HTML, CSS o JS de portal-comunitario/ contenga
# referencias http://, https:// o protocol-relative (//) hacia dominios externos de Internet.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_DIR="$ROOT_DIR/portal-comunitario"

if [ ! -d "$TARGET_DIR" ]; then
  echo "Error: no existe el directorio $TARGET_DIR" >&2
  exit 1
fi

echo "==> Auditando cumplimiento 100 % OFFLINE en $TARGET_DIR (HTML/CSS/JS)..."

python3 - "$TARGET_DIR" <<'PYEOF'
import re
import sys
from pathlib import Path

target = Path(sys.argv[1])
exts = {".html", ".htm", ".css", ".js"}

# Detecta URLs http://, https:// y URLs protocol-relative en atributos HTML/CSS (src="//...", href="//...", url(//...))
URL_RE = re.compile(r"https?://[^\s'\"<>()]+", re.IGNORECASE)
PROTO_REL_RE = re.compile(r"""(?:src|href)\s*=\s*["']//[^/\s'"]+|\burl\(\s*["']?//[^/\s'"]+""", re.IGNORECASE)

# Dominios permitidos (solo intranet local o variables Jinja locales)
LOCAL_HOST_RE = re.compile(
    r"^https?://(?:localhost|127\.0\.0\.1|[a-z0-9.-]+\.vereda|\{\{[^}]+\}\})(?:[:/]|$)",
    re.IGNORECASE,
)

violations = []
checked_files = 0

for path in sorted(target.rglob("*")):
    if not path.is_file() or path.suffix.lower() not in exts:
        continue
    checked_files += 1
    content = path.read_text(encoding="utf-8", errors="replace")
    for lineno, line in enumerate(content.splitlines(), start=1):
        for match in URL_RE.finditer(line):
            url = match.group(0)
            if not LOCAL_HOST_RE.match(url):
                violations.append((path.relative_to(target.parent), lineno, url))
        for match in PROTO_REL_RE.finditer(line):
            violations.append((path.relative_to(target.parent), lineno, match.group(0)))

print(f"Archivos analizados: {checked_files}")

if violations:
    print("[FALLO] Se encontraron referencias a recursos externos de Internet:")
    for rel, lineno, ref in violations:
        print(f"  - {rel}:{lineno} -> {ref}")
    sys.exit(1)

print("[OK] Cumplimiento 100 % OFFLINE verificado: cero enlaces externos (sin CDNs, fuentes ni scripts remotos).")
PYEOF
