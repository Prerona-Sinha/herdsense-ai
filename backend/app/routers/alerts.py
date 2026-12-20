"""Alert center endpoints for viewing, acknowledging, and resolving alerts."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Alert, Animal, utc_now
from app.schemas import AlertResponse, AlertStatusUpdate
from app.services.alert_service import serialize_alert, sync_animal_status

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


@router.get("", response_model=List[AlertResponse])
def list_alerts(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    severity: Optional[str] = Query(default=None),
    species: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    db: Session = Depends(get_db),
):
    query = db.query(Alert).options(joinedload(Alert.animal))
    if status_filter and status_filter != "all":
        query = query.filter(Alert.status == status_filter.lower())
    if severity and severity != "all":
        query = query.filter(Alert.severity == severity.lower())
    if species and species != "all":
        query = query.join(Animal, Animal.id == Alert.animal_id).filter(
            Animal.species == species.lower()
        )

    alerts = query.order_by(desc(Alert.created_at), desc(Alert.id)).limit(limit).all()
    return [serialize_alert(a) for a in alerts]


@router.patch("/{alert_id}", response_model=AlertResponse)
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    db: Session = Depends(get_db),
):
    alert = (
        db.query(Alert)
        .options(joinedload(Alert.animal))
        .filter(Alert.id == alert_id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    alert.status = payload.status
    if payload.status == "resolved":
        alert.resolved_at = utc_now()
    else:
        alert.resolved_at = None

    db.flush()
    if alert.animal:
        sync_animal_status(db, alert.animal)

    db.commit()
    db.refresh(alert)
    return serialize_alert(alert)
