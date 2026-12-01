from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from app.database import get_db
from app import models, schemas
from app.core.security import require_roles

router = APIRouter(prefix="/api/customers", tags=["Customers"])

@router.post("", response_model=schemas.CustomerOut)
def create_customer(
    payload: schemas.CustomerCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "booking_clerk")),
):
    clean_mobile = payload.mobile.strip() if payload.mobile and payload.mobile.strip() else None
    clean_email = str(payload.email).strip() if payload.email else None

    if clean_mobile and db.query(models.Customer).filter(models.Customer.mobile == clean_mobile).first():
        raise HTTPException(409, "A customer with this mobile number already exists")
    if clean_email and db.query(models.Customer).filter(models.Customer.email == clean_email).first():
        raise HTTPException(409, "A customer with this email already exists")
    
    code_seq = db.query(models.Customer).count() + 1
    code = f"CUS-{date.today().strftime('%y%m')}-{code_seq:04d}"
    
    customer = models.Customer(
        customer_code=code,
        name=payload.name.strip().title(),
        customer_type=payload.customer_type,
        mobile=clean_mobile,
        email=clean_email,
        gst_number=payload.gst_number.strip() if payload.gst_number and payload.gst_number.strip() else None,
        credit_limit=payload.credit_limit,
        notes=payload.notes
    )
    customer.addresses = [models.CustomerAddress(**a.model_dump()) for a in payload.addresses]
    db.add(customer)
    
    # Audit log
    audit = models.AuditLog(
        entity_type="Customer",
        entity_id=code,
        action="CREATED",
        user_name="Booking Clerk",
        details=f"Customer registered: {payload.name} ({payload.customer_type})"
    )
    db.add(audit)
    
    db.commit()
    db.refresh(customer)
    return customer

@router.get("", response_model=list[schemas.CustomerOut])
def search_customers(q: str = Query(default="", max_length=120), db: Session = Depends(get_db)):
    query = db.query(models.Customer).options(joinedload(models.Customer.addresses))
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.Customer.name.ilike(like),
                models.Customer.mobile.ilike(like),
                models.Customer.email.ilike(like),
                models.Customer.customer_code.ilike(like),
                models.Customer.gst_number.ilike(like)
            )
        )
    return query.order_by(models.Customer.name).limit(50).all()

@router.get("/{customer_id}", response_model=schemas.CustomerOut)
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).options(joinedload(models.Customer.addresses)).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(404, "Customer not found")
    return customer

@router.post("/{customer_id}/addresses", response_model=schemas.AddressOut)
def add_customer_address(customer_id: int, payload: schemas.AddressIn, db: Session = Depends(get_db)):
    customer = db.get(models.Customer, customer_id)
    if not customer:
        raise HTTPException(404, "Customer not found")
    if payload.is_default:
        db.query(models.CustomerAddress).filter(models.CustomerAddress.customer_id == customer_id).update({"is_default": False})
    addr = models.CustomerAddress(customer_id=customer_id, **payload.model_dump())
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr

@router.get("/{customer_id}/summary")
def get_customer_summary(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).options(joinedload(models.Customer.addresses)).filter(models.Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(404, "Customer not found")

    bookings = db.query(models.Booking).options(
        joinedload(models.Booking.bill).joinedload(models.Bill.payments)
    ).filter(models.Booking.booking_party_id == customer_id).order_by(models.Booking.created_at.desc()).all()

    total_billed = Decimal("0.00")
    total_paid = Decimal("0.00")
    history = []

    for bk in bookings:
        b = bk.bill
        if b:
            paid = sum((p.amount for p in b.payments), Decimal("0.00"))
            bal = b.total_freight - paid
            total_billed += b.total_freight
            total_paid += paid
            history.append({
                "booking_id": bk.id,
                "booking_number": bk.booking_number,
                "booking_date": bk.booking_date.isoformat(),
                "bill_number": b.bill_number,
                "sender_name": bk.sender_name,
                "receiver_name": bk.receiver_name,
                "delivery_area": bk.delivery_area,
                "destination_city": bk.destination_city,
                "total_freight": float(b.total_freight),
                "paid": float(paid),
                "outstanding": float(bal),
                "payment_status": b.payment_status,
                "delivery_status": b.delivery_status,
                "bill_return_status": b.bill_return_status
            })

    return {
        "customer_id": customer.id,
        "customer_code": customer.customer_code,
        "name": customer.name,
        "total_bookings": len(bookings),
        "total_billed": float(total_billed),
        "total_paid": float(total_paid),
        "outstanding_balance": float(total_billed - total_paid),
        "recent_bookings": history
    }
