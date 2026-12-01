from datetime import date, datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app import models, schemas
from app.services.pdf_generator import create_runsheet_pdf
from app.core.security import require_roles

router = APIRouter(prefix="/api/dispatch", tags=["Dispatch & Runsheets"])

@router.get("/vehicles", response_model=list[schemas.VehicleOut])
def list_vehicles(db: Session = Depends(get_db)):
    return db.query(models.Vehicle).filter(models.Vehicle.is_active == True).all()

@router.post("/vehicles", response_model=schemas.VehicleOut)
def create_vehicle(payload: schemas.VehicleCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Vehicle).filter(models.Vehicle.vehicle_number == payload.vehicle_number).first()
    if existing:
        raise HTTPException(409, "Vehicle already registered")
    vehicle = models.Vehicle(**payload.model_dump())
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle

@router.get("/runsheets", response_model=list[schemas.RunsheetOut])
def list_runsheets(db: Session = Depends(get_db)):
    runsheets = db.query(models.DispatchRunsheet).options(
        joinedload(models.DispatchRunsheet.items).joinedload(models.RunsheetItem.bill).joinedload(models.Bill.booking)
    ).order_by(models.DispatchRunsheet.dispatched_at.desc()).limit(50).all()
    
    result = []
    for r in runsheets:
        total_freight = Decimal("0.00")
        items_out = []
        for item in r.items:
            b = item.bill
            bk = b.booking
            total_freight += b.total_freight
            items_out.append({
                "id": item.id,
                "bill_id": b.id,
                "bill_number": b.bill_number,
                "receiver": bk.receiver_name,
                "delivery_address": bk.delivery_address,
                "delivery_area": bk.delivery_area,
                "quantity": bk.quantity,
                "freight": b.total_freight,
                "payment_status": b.payment_status,
                "payment_terms": bk.payment_terms,
                "delivery_status": item.delivery_status,
                "pod_collected": item.pod_collected,
                "remarks": item.remarks
            })
            
        result.append({
            "id": r.id,
            "runsheet_number": r.runsheet_number,
            "date": r.date,
            "vehicle_number": r.vehicle_number,
            "driver_name": r.driver_name,
            "driver_mobile": r.driver_mobile,
            "route_area": r.route_area,
            "status": r.status,
            "dispatched_at": r.dispatched_at,
            "completed_at": r.completed_at,
            "notes": r.notes,
            "total_bills": len(r.items),
            "total_freight": total_freight,
            "items": items_out
        })
    return result

@router.post("/runsheets")
def create_dispatch_runsheet(
    payload: schemas.RunsheetCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles("admin", "booking_clerk")),
):
    if not payload.bill_ids:
        raise HTTPException(400, "Please select at least one bill to dispatch")
        
    count = db.query(models.DispatchRunsheet).count() + 1
    rs_number = f"DRS-{date.today().year}-{count:05d}"
    
    runsheet = models.DispatchRunsheet(
        runsheet_number=rs_number,
        date=date.today(),
        vehicle_number=payload.vehicle_number,
        driver_name=payload.driver_name,
        driver_mobile=payload.driver_mobile,
        route_area=payload.route_area,
        status="Dispatched",
        dispatched_at=datetime.utcnow(),
        notes=payload.notes
    )
    db.add(runsheet)
    db.flush()
    
    total_val = Decimal("0.00")
    for b_id in payload.bill_ids:
        bill = db.get(models.Bill, b_id)
        if not bill:
            continue
        total_val += bill.total_freight
        
        # Update bill status
        bill.delivery_status = "Dispatched"
        bill.bill_return_status = "With Driver"
        if bill.booking:
            bill.booking.status = "Dispatched"
            
        item = models.RunsheetItem(
            runsheet_id=runsheet.id,
            bill_id=bill.id,
            delivery_status="Out for Delivery",
            pod_collected=False
        )
        db.add(item)
        
    # Audit log
    audit = models.AuditLog(
        entity_type="Dispatch",
        entity_id=rs_number,
        action="DISPATCHED",
        user_name="Dispatch Supervisor",
        details=f"Dispatched {len(payload.bill_ids)} bills via {payload.vehicle_number} (Driver: {payload.driver_name}) to {payload.route_area}. Value: ₹{total_val}"
    )
    db.add(audit)
    
    db.commit()
    return {
        "runsheet_id": runsheet.id,
        "runsheet_number": rs_number,
        "total_bills": len(payload.bill_ids),
        "message": f"Runsheet {rs_number} generated and dispatched"
    }

@router.get("/runsheets/{runsheet_id}/pdf")
def download_runsheet_pdf(runsheet_id: int, db: Session = Depends(get_db)):
    runsheet = db.query(models.DispatchRunsheet).options(
        joinedload(models.DispatchRunsheet.items).joinedload(models.RunsheetItem.bill).joinedload(models.Bill.booking)
    ).filter(models.DispatchRunsheet.id == runsheet_id).first()
    
    if not runsheet:
        raise HTTPException(404, "Runsheet not found")
        
    pdf_bytes = create_runsheet_pdf(runsheet, runsheet.items)
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename=Challan_{runsheet.runsheet_number}.pdf"
        }
    )

@router.patch("/runsheets/{runsheet_id}/complete")
def complete_runsheet(runsheet_id: int, db: Session = Depends(get_db)):
    runsheet = db.get(models.DispatchRunsheet, runsheet_id)
    if not runsheet:
        raise HTTPException(404, "Runsheet not found")
    runsheet.status = "Completed"
    runsheet.completed_at = datetime.utcnow()
    db.commit()
    return {"message": "Runsheet marked as completed"}
