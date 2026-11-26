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
    
    unreturned = sum(1 for b in bills if b.bill_return_status == "With Driver")
    bills_awaiting_reconciliation = sum(
        1 for b in bills if b.bill_return_status == "With Driver" or b.delivery_status == "Dispatched"
    )
    active_dispatches = db.query(models.DispatchRunsheet).filter(
        models.DispatchRunsheet.status == "Dispatched"
    ).count()
    
    pending_cash_q = db.query(models.Payment).filter(
        models.Payment.payment_method == "Cash",
        models.Payment.cash_verified == False
    )
    pending_cash_count = pending_cash_q.count()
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
        "pending_cash_verification": pending_cash,
        "active_dispatches": active_dispatches,
        "ready_for_dispatch_bills": in_warehouse,
        "bills_awaiting_reconciliation": bills_awaiting_reconciliation,
        "pending_cash_count": pending_cash_count
    }

@router.get("/insights", response_model=schemas.ReportInsights)
def get_insights(db: Session = Depends(get_db)):
    bills = db.query(models.Bill).options(
        joinedload(models.Bill.booking).joinedload(models.Booking.customer),
        joinedload(models.Bill.payments)
    ).all()
    payments = db.query(models.Payment).all()

    # 1. Daily revenue trend (past 7 days)
    today = date.today()
    day_map = {}
    for i in range(6, -1, -1):
        d_str = (today - timedelta(days=i)).strftime("%d %b")
        day_map[d_str] = {"day": d_str, "billed": 0.0, "collected": 0.0}

    for b in bills:
        b_day = b.created_at.date().strftime("%d %b")
        if b_day in day_map:
            day_map[b_day]["billed"] += float(b.total_freight)

    for p in payments:
        p_day = p.collected_at.date().strftime("%d %b")
        if p_day in day_map:
            day_map[p_day]["collected"] += float(p.amount)

    daily_trend = list(day_map.values())

    # 2. Payment methods split
    method_counts = {}
    for p in payments:
        m = p.payment_method or "Cash"
        method_counts[m] = method_counts.get(m, 0.0) + float(p.amount)
    
    total_col = sum(method_counts.values()) or 1.0
    payment_methods = [
        {"method": k, "amount": v, "percentage": round((v / total_col) * 100, 1)}
        for k, v in method_counts.items()
    ]
    if not payment_methods:
        payment_methods = [{"method": "Cash", "amount": 0.0, "percentage": 100.0}]

    # 3. Top areas
    area_dict = {}
    for b in bills:
        a = b.booking.delivery_area
        area_dict[a] = area_dict.get(a, 0) + 1
    top_areas = [
        {"area": k, "count": v}
        for k, v in sorted(area_dict.items(), key=lambda x: x[1], reverse=True)[:5]
    ]

    # 4. Plain-English Business Insights
    total_freight = sum((b.total_freight for b in bills), Decimal("0"))
    total_collected = sum((p.amount for p in payments), Decimal("0"))
    unpaid_count = sum(1 for b in bills if b.payment_status == "Unpaid")
    top_area_name = top_areas[0]["area"] if top_areas else "Local"
    
    insights = []
    if total_freight > 0:
        recovery_pct = round(float(total_collected / total_freight) * 100, 1)
        insights.append(f"Money Recovery Rate: You have collected {recovery_pct}% of total billed transport charges.")
    if unpaid_count > 0:
        insights.append(f"Pending Collections: {unpaid_count} transport bills are currently awaiting payment.")
    if top_area_name:
        insights.append(f"Busiest Route: {top_area_name} is your highest volume delivery area.")
    insights.append("Cash Settlement: Ensure drivers deposit daily delivery cash with the cashier before evening closing.")

    # 5. Delivery & Return Pipeline Breakdown
    in_wh = sum(1 for b in bills if b.delivery_status == "In Warehouse")
    on_road = sum(1 for b in bills if b.delivery_status == "Dispatched")
    delivered = sum(1 for b in bills if b.delivery_status == "Delivered")
    returned_phys = sum(1 for b in bills if "Returned" in (b.bill_return_status or ""))
    with_driver = sum(1 for b in bills if b.bill_return_status == "With Driver")

    # 6. Top Customers by Freight Billed
    cust_map = {}
    for b in bills:
        cid = b.booking.booking_party_id
        cname = b.booking.customer.name if b.booking.customer else b.booking.sender_name
        if cid not in cust_map:
            cust_map[cid] = {"name": cname, "bookings": 0, "billed": 0.0, "collected": 0.0}
        paid_b = sum((float(p.amount) for p in b.payments), 0.0)
        cust_map[cid]["bookings"] += 1
        cust_map[cid]["billed"] += float(b.total_freight)
        cust_map[cid]["collected"] += paid_b
    top_customers = sorted(cust_map.values(), key=lambda x: x["billed"], reverse=True)[:5]

    return {
        "daily_revenue": daily_trend,
        "payment_methods": payment_methods,
        "top_areas": top_areas,
        "key_insights": insights,
        "delivery_pipeline": {
            "total": len(bills),
            "in_warehouse": in_wh,
            "dispatched": on_road,
            "delivered": delivered,
            "returned_physical": returned_phys,
            "with_driver": with_driver
        },
        "top_customers": top_customers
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
