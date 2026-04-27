from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Cv, OptimizedCv, User
from app.schemas import CvCreate, OptimizedCvCreate, UserCreate


def create_user(db: Session, body: UserCreate) -> User:
    u = User(email=body.email)
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def get_user(db: Session, user_id: UUID) -> User | None:
    return db.get(User, user_id)


def create_cv(db: Session, body: CvCreate) -> Cv:
    row = Cv(
        user_id=body.user_id,
        data=body.data.to_storage_dict(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_cv(db: Session, cv_id: UUID) -> Cv | None:
    return db.get(Cv, cv_id)


def update_cv_data(db: Session, cv: Cv, data: dict) -> Cv:
    cv.data = data
    db.add(cv)
    db.commit()
    db.refresh(cv)
    return cv


def create_optimized_cv(db: Session, cv_id: UUID, body: OptimizedCvCreate) -> OptimizedCv:
    row = OptimizedCv(
        cv_id=cv_id,
        data=body.data.to_storage_dict(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_optimized_cv(db: Session, optimized_id: UUID) -> OptimizedCv | None:
    return db.get(OptimizedCv, optimized_id)


def list_optimized_for_cv(db: Session, cv_id: UUID) -> list[OptimizedCv]:
    return list(
        db.scalars(
            select(OptimizedCv).where(OptimizedCv.cv_id == cv_id).order_by(OptimizedCv.created_at.desc())
        )
    )
