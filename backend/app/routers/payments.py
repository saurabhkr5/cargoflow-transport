from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app import models, schemas
from app.services.pdf_generator import create_payment_receipt_pdf
from app.core.security import require_roles

router = APIRouter(prefix="/api/payments", tags=["Payments & Collections"])

@router.post("/bills/{bill_number}")
def add_payment(
    bill_number: str,
    payload: schemas.PaymentCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "cashier", "booking_clerk")),
):
    bill = db.query(models.Bill).options(joinedload(models.Bill.payments)).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    paid = sum((p.amount for p in bill.payments), Decimal("0"))
    remaining = bill.total_freight - paid
    
    if payload.amount > remaining:
        raise HTTPException(400, f"Payment of ₹{payload.amount} exceeds outstanding balance of ₹{remaining}")
        
    payment = models.Payment(
        bill_id=bill.id,
        amount=payload.amount,
        payment_method=payload.payment_method,
        transaction_ref=payload.transaction_ref,
        collected_by=payload.collected_by,
        notes=payload.notes,
        cash_submitted=True if payload.payment_method == "Cash" else False,
        cash_verified=False if payload.payment_method == "Cash" else True,
        verified_by="Digital Gateway" if payload.payment_method != "Cash" else None
    )
    db.add(payment)
    db.flush()
    
    new_paid = paid + payload.amount
    bill.paid_amount = new_paid
    bill.payment_status = "Fully Paid" if new_paid == bill.total_freight else "Partially Paid"
    
    if new_paid == bill.total_freight and bill.delivery_status == "Delivered":
        bill.lifecycle_status = "Closed"
        
    audit = models.AuditLog(
        entity_type="Payment",
        entity_id=f"RCP-{payment.id}",
        action="PAYMENT_RECEIVED",
        user_name=payload.collected_by,
        details=f"Payment of ₹{payload.amount} received via {payload.payment_method} against bill {bill_number}"
    )
    db.add(audit)
    
    db.commit()
    return {
        "payment_id": payment.id,
        "bill_number": bill_number,
        "paid": float(new_paid),
        "outstanding": float(bill.total_freight - new_paid),
        "payment_status": bill.payment_status,
        "message": f"Payment of ₹{payload.amount} recorded successfully"
    }

@router.get("/collections-summary")
def get_collections_summary(db: Session = Depends(get_db)):
    payments = db.query(models.Payment).options(joinedload(models.Payment.bill)).order_by(models.Payment.collected_at.desc()).all()
    
    total_collected = sum((p.amount for p in payments), Decimal("0"))
    cash_collected = sum((p.amount for p in payments if p.payment_method == "Cash"), Decimal("0"))
    cash_verified = sum((p.amount for p in payments if p.payment_method == "Cash" and p.cash_verified), Decimal("0"))
    cash_pending = sum((p.amount for p in payments if p.payment_method == "Cash" and not p.cash_verified), Decimal("0"))
    upi_bank = sum((p.amount for p in payments if p.payment_method in ["UPI", "Bank Transfer", "Cheque"]), Decimal("0"))
    
    items = []
    for p in payments[:100]:
        items.append({
            "id": p.id,
            "bill_id": p.bill_id,
            "bill_number": p.bill.bill_number if p.bill else "N/A",
            "amount": float(p.amount),
            "payment_method": p.payment_method,
            "transaction_ref": p.transaction_ref,
            "collected_by": p.collected_by,
            "collected_at": p.collected_at.isoformat(),
            "cash_submitted": p.cash_submitted,
            "cash_verified": p.cash_verified,
            "verified_by": p.verified_by,
            "verified_at": p.verified_at.isoformat() if p.verified_at else None,
            "notes": p.notes
        })
        
    return {
        "metrics": {
            "total_collected": float(total_collected),
            "cash_collected": float(cash_collected),
            "cash_verified": float(cash_verified),
            "cash_pending_verification": float(cash_pending),
            "digital_collected": float(upi_bank)
        },
        "payments": items
    }

@router.post("/{payment_id}/verify-cash")
def verify_cash_settlement(
    payment_id: int,
    payload: schemas.PaymentVerifyIn,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "cashier")),
):
    payment = db.get(models.Payment, payment_id)
    if not payment:
        raise HTTPException(404, "Payment record not found")
        
    payment.cash_verified = True
    payment.verified_by = payload.verified_by
    payment.verified_at = datetime.utcnow()
    if payload.notes:
        payment.notes = (payment.notes or "") + f" | Verified: {payload.notes}"
        
    audit = models.AuditLog(
        entity_type="Payment",
        entity_id=f"RCP-{payment.id}",
        action="CASH_VERIFIED",
        user_name=payload.verified_by,
        details=f"Physical cash settlement verified: ₹{payment.amount} by cashier {payload.verified_by}"
    )
    db.add(audit)
    
    db.commit()
    return {"message": "Cash settlement verified and deposited", "payment_id": payment.id}

@router.get("/{payment_id}/receipt-pdf")
def download_payment_receipt_pdf(payment_id: int, db: Session = Depends(get_db)):
    payment = db.query(models.Payment).options(joinedload(models.Payment.bill)).filter(models.Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(404, "Payment record not found")
        
    pdf_bytes = create_payment_receipt_pdf(payment, payment.bill)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename=Receipt_RCP_{payment.id}.pdf"
        }
    )
