from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app import models, schemas
from app.core.security import require_roles

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])

@router.post("")
def create_booking(
    payload: schemas.BookingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "booking_clerk")),
):
    customer = db.get(models.Customer, payload.booking_party_id)
    if not customer:
        raise HTTPException(404, "Booking party / customer not found")
        
    count = db.query(models.Booking).count() + 1
    booking_no = f"BK-{date.today().year}-{count:06d}"
    bill_no = f"CF-{date.today().year}-{count:06d}"
    
    # Process multiple items if provided
    items_to_create = []
    total_qty = 0
    total_wt = Decimal("0.00")
    goods_summary_parts = []
    
    if payload.items:
        for it in payload.items:
            total_qty += it.quantity
            if it.weight_kg:
                total_wt += it.weight_kg
            goods_summary_parts.append(f"{it.quantity} {it.package_type} {it.goods_name}")
            
            items_to_create.append(
                models.BookingItem(
                    goods_name=it.goods_name.strip().title(),
                    package_type=it.package_type.strip().title(),
                    quantity=it.quantity,
                    weight_kg=it.weight_kg,
                    item_rate=it.item_rate,
                    total_amount=it.total_amount if it.total_amount > 0 else (it.item_rate * it.quantity),
                    description=it.description
                )
            )
            
            # Auto-save common good to master library for future reuse
            existing_good = db.query(models.GoodItemMaster).filter(
                models.GoodItemMaster.item_name.ilike(it.goods_name.strip())
            ).first()
            if not existing_good:
                db.add(models.GoodItemMaster(
                    item_name=it.goods_name.strip().title(),
                    package_type=it.package_type.strip().title(),
                    default_rate=it.item_rate
                ))
                
        summary_desc = ", ".join(goods_summary_parts)
    else:
        summary_desc = payload.goods_description or "General Transport Cargo"
        total_qty = payload.quantity or 1
        total_wt = payload.weight_kg or Decimal("0.00")

    # Financial charges breakdown: respect exact 0.00 when other charges are omitted
    if payload.basic_freight > 0 or payload.items:
        items_sum = sum(
            (
                it.total_amount if it.total_amount > 0 else (it.item_rate * it.quantity)
                for it in payload.items
            ),
            Decimal("0.00"),
        )
        basic = payload.basic_freight if payload.basic_freight > 0 else items_sum
        loading = payload.loading_charges or Decimal("0.00")
        delivery = payload.delivery_charges or Decimal("0.00")
        computed_total = basic + loading + delivery
        total_freight = computed_total if computed_total > 0 else payload.freight
    else:
        basic = payload.freight * Decimal("0.85")
        loading = payload.freight * Decimal("0.10")
        delivery = payload.freight * Decimal("0.05")
        total_freight = payload.freight
    
    booking = models.Booking(
        booking_number=booking_no,
        booking_date=date.today(),
        booking_party_id=payload.booking_party_id,
        sender_name=payload.sender_name.strip().title(),
        sender_mobile=payload.sender_mobile,
        receiver_name=payload.receiver_name.strip().title(),
        receiver_mobile=payload.receiver_mobile,
        delivery_address=payload.delivery_address.strip(),
        destination_city=payload.destination_city.strip().title(),
        delivery_area=payload.delivery_area.strip().title(),
        goods_description=summary_desc[:300],
        quantity=total_qty,
        weight_kg=payload.weight_kg if payload.weight_kg is not None else (total_wt if total_wt > 0 else Decimal("0.00")),
        basic_freight=basic,
        loading_charges=loading,
        delivery_charges=delivery,
        freight=total_freight,
        payment_terms=payload.payment_terms,
        payer_name=payload.payer_name.strip(),
        status="In Warehouse"
    )
    booking.items = items_to_create
    db.add(booking)
    db.flush()
    
    # Auto-generate Bill
    bill = models.Bill(
        bill_number=bill_no,
        booking_id=booking.id,
        total_freight=total_freight,
        paid_amount=Decimal("0.00"),
        payment_status="Unpaid" if payload.payment_terms == "To Pay" else "Fully Paid",
        delivery_status="In Warehouse",
        bill_return_status="In Office",
        lifecycle_status="Active"
    )
    db.add(bill)
    db.flush()
    
    if payload.payment_terms == "Paid":
        pm = models.Payment(
            bill_id=bill.id,
            amount=total_freight,
            payment_method="Cash",
            collected_by=current_user.name if current_user else "Booking Counter",
            notes="Collected at origin booking counter",
            cash_submitted=True,
            cash_verified=True,
            verified_by="Origin Counter"
        )
        db.add(pm)
        bill.paid_amount = total_freight
    
    audit = models.AuditLog(
        entity_type="Booking",
        entity_id=booking_no,
        action="CREATED",
        user_name=current_user.name if current_user else "Booking Clerk",
        details=f"Consignment booked: {summary_desc}. Bill: {bill_no}, Freight: ₹{total_freight}, Terms: {payload.payment_terms}, Consignee: {payload.receiver_name}"
    )
    db.add(audit)
    
    db.commit()
    return {
        "booking_id": booking.id,
        "booking_number": booking_no,
        "bill_id": bill.id,
        "bill_number": bill_no,
        "total_packages": total_qty,
        "total_amount": float(total_freight),
        "message": "Booking and bill created successfully"
    }

@router.get("", response_model=list[schemas.BookingOut])
def list_bookings(db: Session = Depends(get_db)):
    return db.query(models.Booking).options(
        joinedload(models.Booking.items)
    ).order_by(models.Booking.created_at.desc()).limit(100).all()
