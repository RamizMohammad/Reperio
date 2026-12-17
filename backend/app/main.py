import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import admin, auth, catalog, contributions, manuals, me, media, search, troubleshooting
from app.config import get_settings
from app.db import session_factory
from app.logging import RequestLogMiddleware, configure_logging

log = logging.getLogger("reperio")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level, settings.log_json)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        if settings.seed_on_start:
            from app.services.seed import seed

            with session_factory()() as db:
                seed(db, settings.content_dir)
        yield

    app = FastAPI(
        lifespan=lifespan,
        title="Reperio API",
        version="0.1.0",
        description="Interactive repair manual platform. Content is served from the published revision of each manual.",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url="/api/redoc",
    )
    app.add_middleware(RequestLogMiddleware)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=False,
                       allow_methods=["*"], allow_headers=["*"])

    for r in (auth.router, catalog.router, manuals.router, troubleshooting.router, search.router, me.router,
              contributions.router, admin.router):
        app.include_router(r, prefix="/api")
    app.include_router(media.router)

    @app.get("/api/health", tags=["system"])
    def health():
        db_ok = True
        try:
            with session_factory()() as db:
                db.execute(text("select 1"))
        except Exception:  # pragma: no cover
            db_ok = False
        return {"status": "ok" if db_ok else "degraded", "database": db_ok}

    @app.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(status_code=422, content={"detail": {"message": "Request is invalid",
                                                                 "errors": exc.errors()}})

    @app.exception_handler(Exception)
    async def unhandled(request: Request, exc: Exception):  # pragma: no cover
        log.exception("unhandled error")
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    return app


app = create_app()
