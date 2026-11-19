from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])

@router.post("")
def create_booking(payload: schemas.BookingCreate, db: Session = Depends(get_db)):
    customer = db.get(models.Customer, payload.booking_party_id)
    if not customer:
        raise HTTPException(404, "Booking customer not found")
        
    count = db.query(models.Booking).count() + 1
    booking_no = f"BK-{date.today().year}-{count:06d}"
    bill_no = f"CF-{date.today().year}-{count:06d}"
    
    # Financial breakdown calculations if not explicitly set
    basic = payload.basic_freight if payload.basic_freight > 0 else payload.freight * Decimal("0.85")
    loading = payload.loading_charges if payload.loading_charges > 0 else payload.freight * Decimal("0.10")
    delivery = payload.delivery_charges if payload.delivery_charges > 0 else payload.freight * Decimal("0.05")
    
    booking = models.Booking(
        booking_number=booking_no,
        booking_date=date.today(),
        booking_party_id=payload.booking_party_id,
        sender_name=payload.sender_name.strip(),
        sender_mobile=payload.sender_mobile,
        receiver_name=payload.receiver_name.strip(),
        receiver_mobile=payload.receiver_mobile,
        delivery_address=payload.delivery_address.strip(),
        destination_city=payload.destination_city.strip(),
        delivery_area=payload.delivery_area.strip(),
        goods_description=payload.goods_description.strip(),
        quantity=payload.quantity,
        weight_kg=payload.weight_kg,
        basic_freight=basic,
        loading_charges=loading,
        delivery_charges=delivery,
        freight=payload.freight,
        payment_terms=payload.payment_terms,
        payer_name=payload.payer_name.strip(),
        status="In Warehouse"
    )
    db.add(booking)
    db.flush()
    
    # Auto-create Bill
    bill = models.Bill(
        bill_number=bill_no,
        booking_id=booking.id,
        total_freight=payload.freight,
        paid_amount=Decimal("0.00"),
        payment_status="Unpaid" if payload.payment_terms == "To Pay" else "Fully Paid",
        delivery_status="In Warehouse",
        bill_return_status="In Office",
        lifecycle_status="Active"
    )
    db.add(bill)
    db.flush()
    
    # If Paid at booking, record initial payment
    if payload.payment_terms == "Paid":
        pm = models.Payment(
            bill_id=bill.id,
            amount=payload.freight,
            payment_method="Cash",
            collected_by="Booking Counter",
            notes="Collected at origin booking counter",
            cash_submitted=True,
            cash_verified=True,
            verified_by="Origin System"
        )
        db.add(pm)
        bill.paid_amount = payload.freight
    
    # Audit log
    audit = models.AuditLog(
        entity_type="Booking",
        entity_id=booking_no,
        action="CREATED",
        user_name="Booking Clerk",
        details=f"Consignment booked. Bill: {bill_no}, Freight: ₹{payload.freight}, Terms: {payload.payment_terms}, Consignee: {payload.receiver_name}"
    )
    db.add(audit)
    
    db.commit()
    return {
        "booking_id": booking.id,
        "booking_number": booking_no,
        "bill_id": bill.id,
        "bill_number": bill_no,
        "message": "Consignment note and transport bill generated successfully"
    }

@router.get("", response_model=list[schemas.BookingOut])
def list_bookings(db: Session = Depends(get_db)):
    return db.query(models.Booking).order_by(models.Booking.created_at.desc()).limit(100).all()
