from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/locations", tags=["Locations"])


def ensure_location_exists(db: Session, state: str, district: str, place: str):
    st = (state or "").strip()
    dt = (district or "").strip()
    pl = (place or "").strip()
    if not st or not dt or not pl:
        return None
    existing = (
        db.query(models.LocationMaster)
        .filter(
            models.LocationMaster.state.ilike(st),
            models.LocationMaster.district.ilike(dt),
            models.LocationMaster.place.ilike(pl),
        )
        .first()
    )
    if existing:
        return existing
    loc = models.LocationMaster(state=st.title(), district=dt.title(), place=pl.title())
    db.add(loc)
    db.flush()
    return loc


@router.get("", response_model=list[schemas.LocationOut])
def list_locations(
    state: str = Query(default=""),
    district: str = Query(default=""),
    db: Session = Depends(get_db),
):
    q = db.query(models.LocationMaster)
    if state.strip():
        q = q.filter(models.LocationMaster.state.ilike(state.strip()))
    if district.strip():
        q = q.filter(models.LocationMaster.district.ilike(district.strip()))
    return q.order_by(
        models.LocationMaster.state,
        models.LocationMaster.district,
        models.LocationMaster.place,
    ).all()


@router.post("", response_model=schemas.LocationOut)
def save_location(payload: schemas.LocationIn, db: Session = Depends(get_db)):
    loc = ensure_location_exists(db, payload.state, payload.district, payload.place)
    db.commit()
    db.refresh(loc)
    return loc
