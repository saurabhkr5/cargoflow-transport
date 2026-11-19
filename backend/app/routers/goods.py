from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/goods", tags=["Goods Library"])

@router.get("", response_model=list[schemas.GoodMasterOut])
def list_goods_master(db: Session = Depends(get_db)):
    return db.query(models.GoodItemMaster).order_by(models.GoodItemMaster.item_name).all()

@router.post("", response_model=schemas.GoodMasterOut)
def save_good_item(payload: schemas.GoodMasterIn, db: Session = Depends(get_db)):
    existing = db.query(models.GoodItemMaster).filter(
        models.GoodItemMaster.item_name.ilike(payload.item_name.strip())
    ).first()
    if existing:
        return existing
        
    good = models.GoodItemMaster(
        item_name=payload.item_name.strip(),
        package_type=payload.package_type,
        default_rate=payload.default_rate,
        description=payload.description
    )
    db.add(good)
    db.commit()
    db.refresh(good)
    return good
