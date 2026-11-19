from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/customers", tags=["Customers"])

@router.post("", response_model=schemas.CustomerOut)
def create_customer(payload: schemas.CustomerCreate, db: Session = Depends(get_db)):
    if payload.mobile and db.query(models.Customer).filter(models.Customer.mobile == payload.mobile).first():
        raise HTTPException(409, "A customer with this mobile number already exists")
    if payload.email and db.query(models.Customer).filter(models.Customer.email == str(payload.email)).first():
        raise HTTPException(409, "A customer with this email already exists")
    
    code_seq = db.query(models.Customer).count() + 1
    code = f"CUS-{date.today().strftime('%y%m')}-{code_seq:04d}"
    
    customer = models.Customer(
        customer_code=code,
        name=payload.name.strip(),
        customer_type=payload.customer_type,
        mobile=payload.mobile,
        email=str(payload.email) if payload.email else None,
        gst_number=payload.gst_number,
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
