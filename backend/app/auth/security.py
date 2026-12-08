from datetime import datetime, timedelta, timezone
from uuid import uuid4
import jwt
from pwdlib import PasswordHash
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select, delete
from sqlalchemy.orm import Session
from app.config.settings import get_settings
from app.database.session import get_db
from app.models.entities import User, AuthSession

password_hasher = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)
DUMMY_HASH = password_hasher.hash("constant-time-placeholder-password")


def issue_token(db: Session, user: User):
    settings = get_settings()
    expiry = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    jti = uuid4().hex
    db.execute(
        delete(AuthSession).where(AuthSession.expires_at < datetime.now(timezone.utc))
    )
    db.add(AuthSession(user_id=user.id, jti=jti, expires_at=expiry))
    db.commit()
    return jwt.encode(
        {
            "sub": str(user.id),
            "jti": jti,
            "exp": expiry,
            "iat": datetime.now(timezone.utc),
            "iss": settings.jwt_issuer,
            "aud": settings.jwt_audience,
        },
        settings.jwt_secret,
        algorithm="HS256",
    )


def decode_token(token):
    settings = get_settings()
    try:
        data = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=["HS256"],
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
            options={"require": ["sub", "jti", "exp", "iat", "iss", "aud"]},
        )
        int(data["sub"])
        return data
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            401, "Session is invalid or expired", headers={"WWW-Authenticate": "Bearer"}
        )


def optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
):
    if credentials is None:
        return None
    data = decode_token(credentials.credentials)
    session = db.scalar(
        select(AuthSession).where(
            AuthSession.jti == data["jti"], AuthSession.user_id == int(data["sub"])
        )
    )
    user = db.get(User, int(data["sub"]))
    if not session or not user:
        raise HTTPException(401, "Session is invalid or expired")
    return user


def current_user(user: User | None = Depends(optional_user)):
    if user is None:
        raise HTTPException(
            401, "Sign in to continue", headers={"WWW-Authenticate": "Bearer"}
        )
    return user


def public_user(user):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "remember_history": user.remember_history,
        "created_at": user.created_at,
    }
