from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app import models, schemas
from app.core.security import require_roles

router = APIRouter(prefix="/api/returns", tags=["Bill Returns & POD Reconciliation"])

@router.get("/dispatches")
def list_dispatch_returns(db: Session = Depends(get_db)):
    runsheets = db.query(models.DispatchRunsheet).options(
        joinedload(models.DispatchRunsheet.items)
        .joinedload(models.RunsheetItem.bill)
        .joinedload(models.Bill.booking),
        joinedload(models.DispatchRunsheet.items)
        .joinedload(models.RunsheetItem.bill)
        .joinedload(models.Bill.payments)
    ).order_by(models.DispatchRunsheet.dispatched_at.desc()).limit(50).all()

    result = []
    for r in runsheets:
        total_bills = len(r.items)
        bills_returned = 0
        items_out = []
        for item in r.items:
            b = item.bill
            bk = b.booking
            paid = sum((p.amount for p in b.payments), Decimal("0"))
            outstanding = b.total_freight - paid
            is_returned = (b.bill_return_status != "With Driver") or item.pod_collected
            if is_returned:
                bills_returned += 1

            items_out.append({
                "runsheet_item_id": item.id,
                "bill_id": b.id,
                "bill_number": b.bill_number,
                "booking_number": bk.booking_number,
                "receiver": bk.receiver_name,
                "receiver_mobile": bk.receiver_mobile,
                "delivery_area": bk.delivery_area,
                "destination_city": bk.destination_city,
                "total_freight": float(b.total_freight),
                "paid": float(paid),
                "outstanding": float(outstanding),
                "payment_terms": bk.payment_terms,
                "payment_status": b.payment_status,
                "delivery_status": b.delivery_status,
                "item_delivery_status": item.delivery_status,
                "bill_return_status": b.bill_return_status,
                "physical_returned": is_returned,
                "pod_receiver_name": b.pod_receiver_name,
                "pod_remarks": b.pod_remarks or item.remarks
            })

        result.append({
            "runsheet_id": r.id,
            "runsheet_number": r.runsheet_number,
            "date": r.date.isoformat(),
            "vehicle_number": r.vehicle_number,
            "driver_name": r.driver_name,
            "driver_mobile": r.driver_mobile,
            "route_area": r.route_area,
            "status": r.status,
            "total_bills": total_bills,
            "bills_returned": bills_returned,
            "bills_pending": max(0, total_bills - bills_returned),
            "items": items_out
        })
    return result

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
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "booking_clerk", "cashier")),
):
    bill = db.query(models.Bill).options(joinedload(models.Bill.booking), joinedload(models.Bill.payments)).filter(models.Bill.bill_number == bill_number).first()
    if not bill:
        raise HTTPException(404, "Bill not found")
        
    is_undelivered = payload.delivery_status in ["Undelivered", "Returned to Godown", "Failed"]
    new_delivery_status = "In Warehouse" if is_undelivered else payload.delivery_status

    bill.delivery_status = new_delivery_status
    if bill.booking:
        bill.booking.status = new_delivery_status
        
    if is_undelivered:
        bill.bill_return_status = "Returned (Undelivered)" if payload.physical_bill_returned else "With Driver"
        bill.pod_remarks = payload.remarks or "Undelivered - physical bill and goods returned to office/godown."
    elif payload.pod_collected:
        bill.bill_return_status = "Returned (POD Verified)"
        bill.pod_received_at = datetime.utcnow()
        bill.pod_receiver_name = payload.receiver_name or bill.booking.receiver_name
        bill.pod_remarks = payload.remarks or "Physical bill returned and stamped by consignee."
    elif payload.physical_bill_returned:
        bill.bill_return_status = "Returned (Unpaid/Pending POD)"
        bill.pod_received_at = datetime.utcnow()
        bill.pod_receiver_name = payload.receiver_name or bill.booking.receiver_name
        bill.pod_remarks = payload.remarks or "Physical bill returned to office."
    else:
        bill.bill_return_status = "Returned (Disputed/Failed)"
        bill.pod_remarks = payload.remarks or "Delivery attempt unsuccessful or POD missing."

    # Update corresponding runsheet item & auto-complete runsheet if all returned
    latest_rs_item = db.query(models.RunsheetItem).filter(
        models.RunsheetItem.bill_id == bill.id
    ).order_by(models.RunsheetItem.id.desc()).first()
    if latest_rs_item:
        latest_rs_item.delivery_status = payload.delivery_status
        latest_rs_item.pod_collected = bool(payload.physical_bill_returned or payload.pod_collected)
        latest_rs_item.remarks = payload.remarks
        db.flush()

        runsheet = db.query(models.DispatchRunsheet).options(
            joinedload(models.DispatchRunsheet.items)
        ).filter(models.DispatchRunsheet.id == latest_rs_item.runsheet_id).first()
        if runsheet and runsheet.items:
            all_returned = all(it.pod_collected or it.delivery_status != "Out for Delivery" for it in runsheet.items)
            if all_returned:
                runsheet.status = "Completed"
                runsheet.completed_at = datetime.utcnow()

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
