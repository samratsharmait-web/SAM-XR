from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi.security import HTTPAuthorizationCredentials
from app.database.session import get_db
from app.auth.security import (
    current_user,
    public_user,
    issue_token,
    password_hasher,
    DUMMY_HASH,
    bearer,
    decode_token,
)
from app.models.entities import User, AuthSession
from app.schemas.contracts import Register, Login, ProfilePatch, PasswordChange

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", status_code=201)
def register(body: Register, db: Session = Depends(get_db)):
    user = User(
        email=str(body.email).lower(),
        name=body.name,
        password_hash=password_hasher.hash(body.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Unable to register with this email")
    return {
        "access_token": issue_token(db, user),
        "token_type": "bearer",
        "user": public_user(user),
    }


@router.post("/login")
def login(body: Login, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == str(body.email).lower()))
    valid = password_hasher.verify(
        body.password, user.password_hash if user else DUMMY_HASH
    )
    if not user or not valid:
        raise HTTPException(401, "Incorrect email or password")
    return {
        "access_token": issue_token(db, user),
        "token_type": "bearer",
        "user": public_user(user),
    }


@router.post("/logout", status_code=204)
def logout(
    user=Depends(current_user),
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    db.execute(
        delete(AuthSession).where(
            AuthSession.jti == decode_token(credentials.credentials)["jti"],
            AuthSession.user_id == user.id,
        )
    )
    db.commit()
    return Response(status_code=204)


@router.get("/profile")
def profile(user=Depends(current_user)):
    return public_user(user)


@router.patch("/profile")
def update_profile(
    body: ProfilePatch, user=Depends(current_user), db: Session = Depends(get_db)
):
    user.name = body.name
    user.remember_history = body.remember_history
    db.commit()
    return public_user(user)


@router.post("/change-password", status_code=204)
def change_password(
    body: PasswordChange, user=Depends(current_user), db: Session = Depends(get_db)
):
    if not password_hasher.verify(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = password_hasher.hash(body.new_password)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.commit()
    return Response(status_code=204)
