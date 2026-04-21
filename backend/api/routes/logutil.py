"""FE → BE log relay: receives JSON log entries from the frontend and appends them to
C:\\dev\\ReleaseStudio\\logs\\frontend.log.  Fire-and-forget from the browser — never
returns an error to the client."""
import logging
from fastapi import APIRouter, Request

router = APIRouter()
fe_log = logging.getLogger("fe")


@router.post("/felog")
async def fe_log_entry(request: Request):
    try:
        body = await request.json()
        level  = str(body.get("level", "info")).upper()
        event  = body.get("event", "?")
        # Build a concise one-liner from the rest of the fields
        extra  = {k: v for k, v in body.items() if k not in ("level", "event", "ts")}
        msg    = f"[FE] {event}  {extra}"
        getattr(fe_log, level.lower(), fe_log.info)(msg)
    except Exception:
        pass   # never fail — browser doesn't care about the response
    return {"ok": True}
