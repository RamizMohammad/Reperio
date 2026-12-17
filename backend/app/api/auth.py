from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models as m
from app.api.deps import current_user
from app.db import get_db
from app.schemas import api
from app.services.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=api.TokenOut, status_code=201)
def register(data: api.RegisterIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.scalar(select(m.User).where(func.lower(m.User.email) == email)):
        raise HTTPException(409, "An account with this email already exists")
    user = m.User(email=email, password_hash=hash_password(data.password), display_name=data.display_name.strip())
    db.add(user)
    db.commit()
    return api.TokenOut(access_token=create_access_token(user.id, user.role), user=api.UserOut.model_validate(user))


@router.post("/login", response_model=api.TokenOut)
def login(data: api.LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(m.User).where(func.lower(m.User.email) == data.email.lower()))
    if user is None or not verify_password(data.password, user.password_hash) or not user.is_active:
        raise HTTPException(401, "Email or password is incorrect")
    return api.TokenOut(access_token=create_access_token(user.id, user.role), user=api.UserOut.model_validate(user))


@router.get("/me", response_model=api.UserOut)
def me(user: m.User = Depends(current_user)):
    return user


@router.patch("/me", response_model=api.UserOut)
def update_me(data: api.UserUpdate, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    if data.display_name:
        user.display_name = data.display_name.strip()
    if data.password:
        if not data.current_password or not verify_password(data.current_password, user.password_hash):
            raise HTTPException(400, "Current password is incorrect")
        user.password_hash = hash_password(data.password)
    db.commit()
    return user
