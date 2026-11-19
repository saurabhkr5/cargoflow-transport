from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app import models, schemas

router = APIRouter(prefix="/api/returns", tags=["Bill Returns & POD Reconciliation"])

@router.get("/pending")
def list_pending_returns(db: Session = Depends(get_db)):
    # Bills currently out with drivers
    bills = db.query(models.Bill).options(
        joinedload(models.Bill.booking),
        joinedload(models.Bill.payments)
    ).filter(models.Bill.bill_return_status == "With Driver").all()
    
    result = []
    for b in bills:
        paid = sum((p.amount for p in b.payments), Decimal("0"))
        result.append({
            "bill_id": b.id,
            "bill_number": b.bill_number,
            "booking_number": b.booking.booking_number,
            "receiver": b.booking.receiver_name,
            "receiver_mobile": b.booking.receiver_mobile,
            "destination_city": b.booking.destination_city,
            "delivery_area": b.booking.delivery_area,
            "total_freight": float(b.total_freight),
            "outstanding": float(b.total_freight - paid),
            "payment_terms": b.booking.payment_terms,
            "delivery_status": b.delivery_status,
            "bill_return_status": b.bill_return_status,
            "created_at": b.created_at.isoformat()
        })
    return result

@router.post("/reconcile/{bill_number}")
def reconcile_bill_return(
    bill_number: str,
    payload: schemas.RunsheetDeliveryUpdate,
    db: Session = Depends(get_db)
):
    bill = db.query(models.Bill).options(joinedload(models.Bill.booking), joinedload(models.Bill.payments)).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    bill.delivery_status = payload.delivery_status
    if bill.booking:
        bill.booking.status = payload.delivery_status
        
    if payload.pod_collected:
        bill.bill_return_status = "Returned (POD Verified)"
        bill.pod_received_at = datetime.utcnow()
        bill.pod_receiver_name = payload.receiver_name or bill.booking.receiver_name
        bill.pod_remarks = payload.remarks or "Physical bill returned and stamped by consignee."
    else:
        bill.bill_return_status = "Returned (Disputed/Failed)"
        bill.pod_remarks = payload.remarks or "Delivery attempt unsuccessful or POD missing."

    # If cash was collected by the driver on delivery
    if payload.payment_amount and payload.payment_amount > 0:
        paid_so_far = sum((p.amount for p in bill.payments), Decimal("0"))
        remaining = bill.total_freight - paid_so_far
        if payload.payment_amount > remaining:
            raise HTTPException(400, f"Collected amount ₹{payload.payment_amount} exceeds balance ₹{remaining}")
            
        payment = models.Payment(
            bill_id=bill.id,
            amount=payload.payment_amount,
            payment_method=payload.payment_method or "Cash",
            collected_by="Delivery Driver (At Consignee)",
            notes=f"Collected upon delivery: {payload.receiver_name or ''}",
            cash_submitted=True,
            cash_verified=False # Pending cashier verification
        )
        db.add(payment)
        
        new_paid = paid_so_far + payload.payment_amount
        bill.paid_amount = new_paid
        bill.payment_status = "Fully Paid" if new_paid == bill.total_freight else "Partially Paid"
        
    # Check if closed
    if bill.payment_status == "Fully Paid" and bill.delivery_status == "Delivered":
        bill.lifecycle_status = "Closed"
        
    # Audit log
    audit = models.AuditLog(
        entity_type="Bill",
        entity_id=bill.bill_number,
        action="POD_RECONCILED",
        user_name="Bill Return Desk",
        details=f"POD reconciled. Status: {payload.delivery_status}, POD verified: {payload.pod_collected}, Cash collected: ₹{payload.payment_amount or 0}"
    )
    db.add(audit)
    
    db.commit()
    return {
        "message": f"Bill {bill.bill_number} POD reconciled successfully",
        "bill_number": bill.bill_number,
        "delivery_status": bill.delivery_status,
        "bill_return_status": bill.bill_return_status,
        "payment_status": bill.payment_status
    }
