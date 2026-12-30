"""The FastAPI app: puts the parts together and turns away requests from elsewhere."""

from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app import db
from app.crm import activities, contacts, dashboard, deals, organizations, pipeline, sample_data
from app.errors import add_error_responses

ALLOWED_HOSTS = {"localhost", "127.0.0.1"}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    sample_data.prepare()
    yield
    db.engine().dispose()


app = FastAPI(title="Accountable", lifespan=lifespan)
add_error_responses(app)
for part in (organizations, contacts, deals, activities, pipeline, dashboard):
    app.include_router(part.router)


@app.middleware("http")
async def only_this_app(request: Request, call_next):
    """There is no sign-in, so a website open in the same browser must not get through."""
    host = request.headers.get("host", "")
    if urlsplit(f"//{host}").hostname not in ALLOWED_HOSTS:
        return JSONResponse({"message": "Unknown host name"}, 400)
    origin = request.headers.get("origin")
    if origin is not None and urlsplit(origin).netloc != host:
        return JSONResponse({"message": "Requests from other sites are refused"}, 403)
    if request.method in {"POST", "PUT", "PATCH"}:
        kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if kind != "application/json":
            return JSONResponse({"message": "Changes must be sent as JSON"}, 415)
    return await call_next(request)


@app.get("/api/health")
def health():
    return {"status": "ok"}
