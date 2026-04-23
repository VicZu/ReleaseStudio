"""Release Studio — FastAPI backend. Port 8002."""
import logging
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import runs, validate, build, preview, logutil

# ── File logging setup ────────────────────────────────────────────────────────
LOGS_DIR = Path(r"C:\dev\ReleaseStudio\logs")
LOGS_DIR.mkdir(exist_ok=True)

_FMT = logging.Formatter("%(asctime)s [%(levelname)-5s] %(name)s: %(message)s",
                          datefmt="%Y-%m-%d %H:%M:%S")

def _add_file_handler(logger_name: str, filename: str, level=logging.DEBUG):
    h = RotatingFileHandler(LOGS_DIR / filename, maxBytes=5_000_000, backupCount=3, encoding="utf-8")
    h.setFormatter(_FMT)
    h.setLevel(level)
    lg = logging.getLogger(logger_name)
    lg.setLevel(level)
    lg.addHandler(h)
    return lg

# backend.log  — all app loggers (runs, resolver, etc.)
_be_handler = RotatingFileHandler(LOGS_DIR / "backend.log", maxBytes=5_000_000, backupCount=3, encoding="utf-8")
_be_handler.setFormatter(_FMT)
_be_handler.setLevel(logging.DEBUG)
logging.getLogger().setLevel(logging.DEBUG)
logging.getLogger().addHandler(_be_handler)

# frontend.log — entries relayed from the browser via POST /api/release/felog
_add_file_handler("fe", "frontend.log", logging.DEBUG)

# Also keep console output (encoding-safe on Windows cp1252)
_console = logging.StreamHandler(sys.stdout)
_console.setFormatter(_FMT)
_console.setLevel(logging.INFO)
_console.stream = open(sys.stdout.fileno(), mode='w', encoding='utf-8', errors='replace', closefd=False)
logging.getLogger().addHandler(_console)

_log = logging.getLogger("main")
_log.info("Release Studio backend starting -- logs -> %s", LOGS_DIR)
# ─────────────────────────────────────────────────────────────────────────────

app = FastAPI(title="Release Studio API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", "http://127.0.0.1:5173",  # Vite default fallback
        "http://localhost:5174", "http://127.0.0.1:5174",  # Vite fallback +1
        "http://localhost:5175", "http://127.0.0.1:5175",  # pinned port
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(runs.router,     prefix="/api/release", tags=["runs"])
app.include_router(validate.router, prefix="/api/release", tags=["validate"])
app.include_router(build.router,    prefix="/api/release", tags=["build"])
app.include_router(preview.router,  prefix="/api/release", tags=["preview"])
app.include_router(logutil.router,  prefix="/api/release", tags=["log"])


@app.get("/")
def root():
    return {"service": "Release Studio API", "status": "ok", "docs": "/docs"}
