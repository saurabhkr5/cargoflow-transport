from datetime import datetime, date, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])

@router.get("/summary", response_model=schemas.DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    bills = db.query(models.Bill).options(joinedload(models.Bill.payments)).all()
    
    total_freight = sum((b.total_freight for b in bills), Decimal("0"))
    collected = sum((sum((p.amount for p in b.payments), Decimal("0")) for b in bills), Decimal("0"))
    outstanding = total_freight - collected
    
    unpaid = sum(1 for b in bills if b.payment_status == "Unpaid")
    partial = sum(1 for b in bills if b.payment_status == "Partially Paid")
    
    in_warehouse = sum(1 for b in bills if b.delivery_status == "In Warehouse")
    dispatched = sum(1 for b in bills if b.delivery_status == "Dispatched")
    delivered = sum(1 for b in bills if b.delivery_status == "Delivered")
    
    unreturned = sum(1 for b in bills if b.bill_return_status in ["With Driver", "Not Dispatched", "In Office"] and b.delivery_status != "Delivered")
    
    # Cash pending cashier verification
    pending_cash = db.query(func.coalesce(func.sum(models.Payment.amount), Decimal("0"))).filter(
        models.Payment.payment_method == "Cash",
        models.Payment.cash_verified == False
    ).scalar() or Decimal("0")
    
    return {
        "customers": db.query(models.Customer).count(),
        "bookings": db.query(models.Booking).count(),
        "bills": len(bills),
        "total_freight": total_freight,
        "collected": collected,
        "outstanding": outstanding,
        "unpaid_bills": unpaid,
        "partial_bills": partial,
        "in_warehouse_bills": in_warehouse,
        "dispatched_bills": dispatched,
        "delivered_bills": delivered,
        "unreturned_bills": unreturned,
        "pending_cash_verification": pending_cash
    }

@router.get("/aging", response_model=schemas.OutstandingAging)
def get_outstanding_aging(db: Session = Depends(get_db)):
    bills = db.query(models.Bill).options(joinedload(models.Bill.payments)).all()
    now = datetime.utcnow()
    
    aging = {
        "days_0_7": Decimal("0.00"),
        "days_8_15": Decimal("0.00"),
        "days_16_30": Decimal("0.00"),
        "days_30_plus": Decimal("0.00"),
        "total": Decimal("0.00")
    }
    
    for b in bills:
        paid = sum((p.amount for p in b.payments), Decimal("0"))
        bal = b.total_freight - paid
        if bal <= 0:
            continue
            
        aging["total"] += bal
        age_days = (now - b.created_at).days
        if age_days <= 7:
            aging["days_0_7"] += bal
        elif age_days <= 15:
            aging["days_8_15"] += bal
        elif age_days <= 30:
            aging["days_16_30"] += bal
        else:
            aging["days_30_plus"] += bal
            
    return aging

@router.get("/areas", response_model=list[schemas.AreaPerformance])
def get_area_performance(db: Session = Depends(get_db)):
    bills = db.query(models.Bill).options(joinedload(models.Bill.booking), joinedload(models.Bill.payments)).all()
    
    area_dict = {}
    for b in bills:
        area = b.booking.delivery_area
        paid = sum((p.amount for p in b.payments), Decimal("0"))
        
        if area not in area_dict:
            area_dict[area] = {
                "area": area,
                "total_shipments": 0,
                "total_freight": Decimal("0.00"),
                "collected": Decimal("0.00"),
                "outstanding": Decimal("0.00")
            }
        area_dict[area]["total_shipments"] += 1
        area_dict[area]["total_freight"] += b.total_freight
        area_dict[area]["collected"] += paid
        area_dict[area]["outstanding"] += (b.total_freight - paid)
        
    return list(area_dict.values())
