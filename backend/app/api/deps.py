from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app import models as m
from app.db import get_db
from app.services.security import decode_token

bearer = HTTPBearer(auto_error=False)


def current_user_optional(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)
) -> m.User | None:
    if creds is None:
        return None
    try:
        payload = decode_token(creds.credentials)
    except Exception:
        raise HTTPException(401, "Invalid or expired token", headers={"WWW-Authenticate": "Bearer"})
    user = db.get(m.User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(401, "Account not found or disabled")
    return user


def current_user(user: m.User | None = Depends(current_user_optional)) -> m.User:
    if user is None:
        raise HTTPException(401, "Sign in required", headers={"WWW-Authenticate": "Bearer"})
    return user


def require_editor(user: m.User = Depends(current_user)) -> m.User:
    if user.role not in ("editor", "admin"):
        raise HTTPException(403, "Editor role required")
    return user


def require_admin(user: m.User = Depends(current_user)) -> m.User:
    if user.role != "admin":
        raise HTTPException(403, "Admin role required")
    return user
