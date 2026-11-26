from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from app.database import get_db
from app import models, schemas
from app.services.pdf_generator import create_lr_pdf

router = APIRouter(prefix="/api/bills", tags=["Bills & LR"])

@router.get("", response_model=list[schemas.BillOut])
def list_bills(
    q: str = "",
    status: str | None = None,
    delivery_status: str | None = None,
    return_status: str | None = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.Bill).join(models.Booking).options(
        joinedload(models.Bill.booking).joinedload(models.Booking.customer),
        joinedload(models.Bill.booking).joinedload(models.Booking.items),
        joinedload(models.Bill.payments)
    )
    
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.Bill.bill_number.ilike(like),
                models.Booking.booking_number.ilike(like),
                models.Booking.receiver_name.ilike(like),
                models.Booking.receiver_mobile.ilike(like),
                models.Booking.sender_name.ilike(like),
                models.Booking.sender_mobile.ilike(like),
                models.Booking.delivery_area.ilike(like),
                models.Booking.destination_city.ilike(like)
            )
        )
    if status:
        query = query.filter(models.Bill.payment_status == status)
    if delivery_status:
        query = query.filter(models.Bill.delivery_status == delivery_status)
    if return_status:
        query = query.filter(models.Bill.bill_return_status == return_status)
        
    bills = query.order_by(models.Bill.created_at.desc()).limit(200).all()
    
    result = []
    for b in bills:
        paid = sum((p.amount for p in b.payments), Decimal("0"))
        outstanding = b.total_freight - paid
        result.append({
            "id": b.id,
            "bill_number": b.bill_number,
            "booking_id": b.booking_id,
            "booking_date": b.booking.booking_date,
            "total_freight": b.total_freight,
            "paid": paid,
            "outstanding": outstanding,
            "payment_status": b.payment_status,
            "delivery_status": b.delivery_status,
            "bill_return_status": b.bill_return_status,
            "lifecycle_status": b.lifecycle_status,
            "receiver": b.booking.receiver_name,
            "receiver_mobile": b.booking.receiver_mobile,
            "sender": b.booking.sender_name,
            "sender_mobile": b.booking.sender_mobile,
            "booking_party_id": b.booking.booking_party_id,
            "booking_party_name": b.booking.customer.name if b.booking.customer else None,
            "area": b.booking.delivery_area,
            "city": b.booking.destination_city,
            "goods_description": b.booking.goods_description,
            "quantity": b.booking.quantity,
            "weight_kg": b.booking.weight_kg,
            "payment_terms": b.booking.payment_terms,
            "payer_name": b.booking.payer_name,
            "pod_received_at": b.pod_received_at,
            "pod_receiver_name": b.pod_receiver_name,
            "pod_remarks": b.pod_remarks,
            "created_at": b.created_at,
            "items": b.booking.items
        })
    return result

@router.get("/{bill_number}")
def get_bill_detail(bill_number: str, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).options(
        joinedload(models.Bill.booking).joinedload(models.Booking.items),
        joinedload(models.Bill.payments),
        joinedload(models.Bill.runsheet_items).joinedload(models.RunsheetItem.runsheet)
    ).filter(models.Bill.bill_number == bill_number).first()
    
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    customer = db.get(models.Customer, bill.booking.booking_party_id)
    paid = sum((p.amount for p in bill.payments), Decimal("0"))
    audit_logs = db.query(models.AuditLog).filter(
        models.AuditLog.entity_id.in_([bill.bill_number, bill.booking.booking_number])
    ).order_by(models.AuditLog.created_at.desc()).all()
    
    return {
        "id": bill.id,
        "bill_number": bill.bill_number,
        "booking": {
            "booking_number": bill.booking.booking_number,
            "booking_date": bill.booking.booking_date,
            "sender_name": bill.booking.sender_name,
            "sender_mobile": bill.booking.sender_mobile,
            "receiver_name": bill.booking.receiver_name,
            "receiver_mobile": bill.booking.receiver_mobile,
            "delivery_address": bill.booking.delivery_address,
            "destination_city": bill.booking.destination_city,
            "delivery_area": bill.booking.delivery_area,
            "goods_description": bill.booking.goods_description,
            "quantity": bill.booking.quantity,
            "weight_kg": float(bill.booking.weight_kg or 0),
            "basic_freight": float(bill.booking.basic_freight),
            "loading_charges": float(bill.booking.loading_charges),
            "delivery_charges": float(bill.booking.delivery_charges),
            "freight": float(bill.booking.freight),
            "payment_terms": bill.booking.payment_terms,
            "payer_name": bill.booking.payer_name,
            "items": [
                {
                    "id": it.id,
                    "goods_name": it.goods_name,
                    "package_type": it.package_type,
                    "quantity": it.quantity,
                    "item_rate": float(it.item_rate),
                    "total_amount": float(it.total_amount)
                } for it in bill.booking.items
            ]
        },
        "customer": {
            "id": customer.id if customer else None,
            "customer_code": customer.customer_code if customer else "N/A",
            "name": customer.name if customer else "N/A",
            "mobile": customer.mobile if customer else "N/A"
        },
        "total_freight": float(bill.total_freight),
        "paid": float(paid),
        "outstanding": float(bill.total_freight - paid),
        "payment_status": bill.payment_status,
        "delivery_status": bill.delivery_status,
        "bill_return_status": bill.bill_return_status,
        "lifecycle_status": bill.lifecycle_status,
        "pod_receiver_name": bill.pod_receiver_name,
        "pod_received_at": bill.pod_received_at.isoformat() if bill.pod_received_at else None,
        "pod_remarks": bill.pod_remarks,
        "runsheet_history": [
            {
                "runsheet_id": ri.runsheet.id,
                "runsheet_number": ri.runsheet.runsheet_number,
                "date": ri.runsheet.date.isoformat(),
                "vehicle_number": ri.runsheet.vehicle_number,
                "driver_name": ri.runsheet.driver_name,
                "driver_mobile": ri.runsheet.driver_mobile,
                "route_area": ri.runsheet.route_area,
                "delivery_status": ri.delivery_status,
                "pod_collected": ri.pod_collected,
                "remarks": ri.remarks
            } for ri in bill.runsheet_items if ri.runsheet
        ],
        "payments": [
            {
                "id": p.id,
                "amount": float(p.amount),
                "payment_method": p.payment_method,
                "transaction_ref": p.transaction_ref,
                "collected_by": p.collected_by,
                "collected_at": p.collected_at.isoformat(),
                "cash_verified": p.cash_verified,
                "verified_by": p.verified_by,
                "notes": p.notes
            } for p in bill.payments
        ],
        "audit_logs": [
            {
                "id": al.id,
                "action": al.action,
                "user_name": al.user_name,
                "details": al.details,
                "created_at": al.created_at.isoformat()
            } for al in audit_logs
        ],
        "created_at": bill.created_at.isoformat()
    }

@router.get("/{bill_number}/pdf")
def download_bill_pdf(bill_number: str, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).options(
        joinedload(models.Bill.booking).joinedload(models.Booking.items)
    ).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    customer = db.get(models.Customer, bill.booking.booking_party_id)
    pdf_bytes = create_lr_pdf(bill.booking, bill, customer)
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename=LR_{bill.bill_number}.pdf"
        }
    )

@router.patch("/{bill_number}/status")
def update_bill_status(bill_number: str, payload: schemas.BillStatusUpdate, db: Session = Depends(get_db)):
    bill = db.query(models.Bill).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    changes = []
    if payload.delivery_status and payload.delivery_status != bill.delivery_status:
        changes.append(f"delivery: {bill.delivery_status} -> {payload.delivery_status}")
        bill.delivery_status = payload.delivery_status
        if bill.booking:
            bill.booking.status = payload.delivery_status
            
    if payload.bill_return_status and payload.bill_return_status != bill.bill_return_status:
        changes.append(f"return: {bill.bill_return_status} -> {payload.bill_return_status}")
        bill.bill_return_status = payload.bill_return_status
        
    if payload.pod_receiver_name:
        bill.pod_receiver_name = payload.pod_receiver_name
    if payload.pod_remarks:
        bill.pod_remarks = payload.pod_remarks
        
    audit = models.AuditLog(
        entity_type="Bill",
        entity_id=bill_number,
        action="STATUS_CHANGED",
        user_name="Operations Staff",
        details="; ".join(changes) if changes else "Updated status details"
    )
    db.add(audit)
    db.commit()
    return {"message": "Bill status updated", "bill_number": bill.bill_number}
