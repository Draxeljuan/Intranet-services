import hmac
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("DB_PATH", str(BASE_DIR / "data" / "comunidad.db")))
MODERATOR_PIN = os.getenv("MODERATOR_PIN", "1234").strip()
DOMAIN_SUFFIX = os.getenv("DOMAIN_SUFFIX", "vereda").strip().lstrip(".")

ALLOWED_CATEGORIES = [
    "JAC",
    "Transporte",
    "Trueque/Ventas",
    "Escuela",
    "Urgente",
]

# Hora local de Colombia (UTC-5) sin depender de paquetes externos tzdata
COLOMBIA_TZ = timezone(timedelta(hours=-5))

SAMPLE_ANNOUNCEMENTS = [
    (
        "Junta de Acción Comunal",
        "JAC",
        "Se convoca a todos los vecinos de la vereda este domingo a las 9:00 a.m. en la caseta comunal para coordinar el mantenimiento de la vía terciaria y la jornada de limpieza del acueducto veredal.",
    ),
    (
        "Don Ernesto - Ruta Veredal",
        "Transporte",
        "Recordatorio de horario de la ruta hacia Fusagasugá: salida a las 6:15 a.m. desde el cruce de la escuela y regreso desde el terminal a las 2:30 p.m. Favor estar 10 minutos antes.",
    ),
    (
        "Familia Rojas (Finca El Mirador)",
        "Trueque/Ventas",
        "Tenemos cosecha fresca de papa criolla, cuajada campesina y huevos criollos. Se vende a precio de vereda o se cambia por mora, panela o leña seca.",
    ),
]


def now_colombia_str() -> str:
    return datetime.now(COLOMBIA_TZ).strftime("%Y-%m-%d %H:%M")


@contextmanager
def get_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS anuncios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alias TEXT NOT NULL,
                categoria TEXT NOT NULL,
                mensaje TEXT NOT NULL,
                creado_en TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS chat_mensajes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alias TEXT NOT NULL,
                mensaje TEXT NOT NULL,
                creado_en TEXT NOT NULL
            )
            """
        )
        count = conn.execute("SELECT COUNT(*) FROM anuncios").fetchone()[0]
        if count == 0:
            ts = now_colombia_str()
            conn.executemany(
                "INSERT INTO anuncios (alias, categoria, mensaje, creado_en) VALUES (?, ?, ?, ?)",
                [(alias, cat, msg, ts) for alias, cat, msg in SAMPLE_ANNOUNCEMENTS],
            )


def verify_pin(pin: Optional[str]) -> None:
    if not pin or not hmac.compare_digest(pin.strip(), MODERATOR_PIN):
        raise HTTPException(status_code=403, detail="PIN de moderación incorrecto.")


class AnuncioCreate(BaseModel):
    alias: str = Field(..., min_length=2, max_length=60)
    categoria: str = Field(..., min_length=2, max_length=30)
    mensaje: str = Field(..., min_length=3, max_length=800)


class ChatCreate(BaseModel):
    alias: str = Field(..., min_length=2, max_length=60)
    mensaje: str = Field(..., min_length=1, max_length=400)


class DeletePinRequest(BaseModel):
    pin: str = Field(..., min_length=1, max_length=32)


app = FastAPI(title="Red Comunitaria Sumapaz - Intranet Local", docs_url=None, redoc_url=None)
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/", response_class=HTMLResponse)
def portal_hub(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "domain_suffix": DOMAIN_SUFFIX,
            "url_kolibri": f"http://aprende.{DOMAIN_SUFFIX}",
            "url_kiwix": f"http://wiki.{DOMAIN_SUFFIX}",
            "url_ia": f"http://ia.{DOMAIN_SUFFIX}",
        },
    )


@app.get("/comunidad", response_class=HTMLResponse)
def comunidad_page(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="comunidad.html",
        context={
            "categories": ALLOWED_CATEGORIES,
            "domain_suffix": DOMAIN_SUFFIX,
        },
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "mode": "offline-local", "hora_local": now_colombia_str()}


@app.get("/api/anuncios")
def list_anuncios(categoria: Optional[str] = Query(default=None)):
    with get_db() as conn:
        if categoria and categoria != "Todas":
            if categoria not in ALLOWED_CATEGORIES:
                raise HTTPException(status_code=400, detail="Categoría no válida.")
            rows = conn.execute(
                "SELECT id, alias, categoria, mensaje, creado_en FROM anuncios WHERE categoria = ? ORDER BY id DESC LIMIT 100",
                (categoria,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, alias, categoria, mensaje, creado_en FROM anuncios ORDER BY id DESC LIMIT 100"
            ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/anuncios", status_code=201)
def create_anuncio(payload: AnuncioCreate):
    alias = payload.alias.strip()
    categoria = payload.categoria.strip()
    mensaje = payload.mensaje.strip()

    if len(alias) < 2:
        raise HTTPException(status_code=400, detail="Escribe tu nombre o alias (mínimo 2 caracteres).")
    if categoria not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail="Categoría no válida.")
    if len(mensaje) < 3:
        raise HTTPException(status_code=400, detail="El mensaje es demasiado corto.")

    creado_en = now_colombia_str()
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO anuncios (alias, categoria, mensaje, creado_en) VALUES (?, ?, ?, ?)",
            (alias, categoria, mensaje, creado_en),
        )
        anuncio_id = cur.lastrowid

    return {
        "id": anuncio_id,
        "alias": alias,
        "categoria": categoria,
        "mensaje": mensaje,
        "creado_en": creado_en,
    }


@app.delete("/api/anuncios/{anuncio_id}")
def delete_anuncio(
    anuncio_id: int,
    body: Optional[DeletePinRequest] = None,
    x_moderator_pin: Optional[str] = Header(default=None),
):
    pin = body.pin if body else x_moderator_pin
    verify_pin(pin)

    with get_db() as conn:
        cur = conn.execute("DELETE FROM anuncios WHERE id = ?", (anuncio_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Anuncio no encontrado.")
    return {"deleted": True, "id": anuncio_id}


@app.get("/api/chat")
def list_chat(after_id: int = Query(default=0, ge=0)):
    with get_db() as conn:
        if after_id > 0:
            rows = conn.execute(
                "SELECT id, alias, mensaje, creado_en FROM chat_mensajes WHERE id > ? ORDER BY id ASC LIMIT 100",
                (after_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, alias, mensaje, creado_en FROM (
                    SELECT id, alias, mensaje, creado_en
                    FROM chat_mensajes
                    ORDER BY id DESC
                    LIMIT 100
                ) ORDER BY id ASC
                """
            ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/chat", status_code=201)
def create_chat_message(payload: ChatCreate):
    alias = payload.alias.strip()
    mensaje = payload.mensaje.strip()

    if len(alias) < 2:
        raise HTTPException(status_code=400, detail="Escribe tu nombre o alias (mínimo 2 caracteres).")
    if not mensaje:
        raise HTTPException(status_code=400, detail="El mensaje no puede estar vacío.")

    creado_en = now_colombia_str()
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO chat_mensajes (alias, mensaje, creado_en) VALUES (?, ?, ?)",
            (alias, mensaje, creado_en),
        )
        msg_id = cur.lastrowid
        # Conservar únicamente los últimos 100 mensajes en SQLite
        conn.execute(
            """
            DELETE FROM chat_mensajes
            WHERE id NOT IN (
                SELECT id FROM chat_mensajes ORDER BY id DESC LIMIT 100
            )
            """
        )

    return {
        "id": msg_id,
        "alias": alias,
        "mensaje": mensaje,
        "creado_en": creado_en,
    }


@app.delete("/api/chat/{msg_id}")
def delete_chat_message(
    msg_id: int,
    body: Optional[DeletePinRequest] = None,
    x_moderator_pin: Optional[str] = Header(default=None),
):
    pin = body.pin if body else x_moderator_pin
    verify_pin(pin)

    with get_db() as conn:
        cur = conn.execute("DELETE FROM chat_mensajes WHERE id = ?", (msg_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Mensaje no encontrado.")
    return {"deleted": True, "id": msg_id}
