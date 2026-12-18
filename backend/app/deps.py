"""FastAPI dependencies for database sessions and demo identity resolution."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated, Iterator, Literal, Optional

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from .models import Company, Driver
from .seed import DEMO_COMPANY_ID, DISPATCHER_ID


def get_db(request: Request) -> Iterator[Session]:
    """Yield a scoped SQLAlchemy session attached to the current app state."""
    session_factory = request.app.state.session_factory
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


DbSession = Annotated[Session, Depends(get_db)]


@dataclass(frozen=True)
class Identity:
    id: str
    role: Literal["driver", "dispatcher"]
    company_id: str
    company_name: str
    driver_name: Optional[str] = None


def get_identity(
    db: DbSession,
    x_demo_identity: Annotated[Optional[str], Header(alias="X-Demo-Identity")] = None,
) -> Identity:
    raw = (x_demo_identity or "").strip()
    if not raw:
        raise HTTPException(
            status_code=401,
            detail="認証ヘッダー X-Demo-Identity を指定してください。",
        )

    if raw == DISPATCHER_ID:
        company = db.get(Company, DEMO_COMPANY_ID)
        if company is None:
            raise HTTPException(
                status_code=401,
                detail="配車担当者のデモ企業が見つかりません。",
            )
        return Identity(
            id=DISPATCHER_ID,
            role="dispatcher",
            company_id=company.id,
            company_name=company.name,
        )

    driver = db.get(Driver, raw)
    if driver is None:
        raise HTTPException(
            status_code=401,
            detail="不明なデモIDです。X-Demo-Identity を確認してください。",
        )
    company = db.get(Company, driver.company_id)
    return Identity(
        id=driver.id,
        role="driver",
        company_id=driver.company_id,
        company_name=company.name if company is not None else "",
        driver_name=driver.name,
    )


IdentityDep = Annotated[Identity, Depends(get_identity)]


def require_driver(identity: IdentityDep) -> Identity:
    if identity.role != "driver":
        raise HTTPException(
            status_code=403,
            detail="この操作はドライバーアカウントでのみ利用できます。",
        )
    return identity


def require_dispatcher(identity: IdentityDep) -> Identity:
    if identity.role != "dispatcher":
        raise HTTPException(
            status_code=403,
            detail="この操作は配車担当者（dispatcher）でのみ利用できます。",
        )
    return identity


DriverIdentity = Annotated[Identity, Depends(require_driver)]
DispatcherIdentity = Annotated[Identity, Depends(require_dispatcher)]
