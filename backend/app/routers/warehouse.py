from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from app.database import get_db
from app import models

router = APIRouter(prefix="/api/warehouse", tags=["Warehouse & Staging"])

@router.get("/inventory")
def get_warehouse_inventory(db: Session = Depends(get_db)):
    # Bills currently resting in warehouse
    bills = db.query(models.Bill).options(
        joinedload(models.Bill.booking)
    ).filter(models.Bill.delivery_status == "In Warehouse").all()
    
    # Area-wise segregation
    area_map = {}
    total_packages = 0
    total_weight = Decimal("0.00")
    total_freight = Decimal("0.00")
    
    items = []
    for b in bills:
        bk = b.booking
        area = bk.delivery_area
        total_packages += bk.quantity
        total_weight += bk.weight_kg
        total_freight += b.total_freight
        
        if area not in area_map:
            area_map[area] = {"area": area, "packages": 0, "bills_count": 0, "weight": Decimal("0.00")}
        area_map[area]["packages"] += bk.quantity
        area_map[area]["bills_count"] += 1
        area_map[area]["weight"] += bk.weight_kg
        
        items.append({
            "bill_id": b.id,
            "bill_number": b.bill_number,
            "booking_number": bk.booking_number,
            "sender": bk.sender_name,
            "receiver": bk.receiver_name,
            "destination_city": bk.destination_city,
            "delivery_area": bk.delivery_area,
            "goods_description": bk.goods_description,
            "quantity": bk.quantity,
            "weight_kg": float(bk.weight_kg),
            "total_freight": float(b.total_freight),
            "payment_terms": bk.payment_terms,
            "payment_status": b.payment_status,
            "created_at": b.created_at.isoformat()
        })
        
    return {
        "summary": {
            "total_bills_in_warehouse": len(bills),
            "total_packages": total_packages,
            "total_weight_kg": float(total_weight),
            "total_freight_value": float(total_freight),
            "distinct_areas": len(area_map)
        },
        "areas_summary": [
            {
                "area": k,
                "packages": v["packages"],
                "bills_count": v["bills_count"],
                "weight_kg": float(v["weight"])
            } for k, v in area_map.items()
        ],
        "inventory": items
    }

@router.post("/check-in/{bill_id}")
def warehouse_check_in(bill_id: int, db: Session = Depends(get_db)):
    bill = db.get(models.Bill, bill_id)
    if not bill:
        return {"error": "Bill not found"}
    bill.delivery_status = "In Warehouse"
    if bill.booking:
        bill.booking.status = "In Warehouse"
    db.commit()
    return {"message": f"Bill {bill.bill_number} checked in to warehouse"}
