import re
import time
from collections import defaultdict, deque
from threading import Lock
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app import models

router = APIRouter(prefix="/api/public", tags=["Public Tracking"])

BILL_NUMBER_PATTERN = re.compile(r"^[A-Za-z0-9\-_]{3,40}$")

# In-memory sliding-window rate limiter (per client IP)
RATE_LIMIT_MAX_REQUESTS = 15
RATE_LIMIT_WINDOW_SECONDS = 60
_rate_limit_buckets: dict[str, deque[float]] = defaultdict(deque)
_rate_limit_lock = Lock()


def reset_rate_limiter() -> None:
    """Clear rate-limit buckets (used by automated tests)."""
    with _rate_limit_lock:
        _rate_limit_buckets.clear()


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(request: Request) -> None:
    ip = _get_client_ip(request)
    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS

    with _rate_limit_lock:
        bucket = _rate_limit_buckets[ip]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_MAX_REQUESTS:
            retry_after = max(1, int(RATE_LIMIT_WINDOW_SECONDS - (now - bucket[0])))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many tracking requests. Please wait a moment and try again.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)


def _format_iso(dt) -> str | None:
    if dt is None:
        return None
    return dt.isoformat()


def _build_tracking_payload(bill: models.Bill) -> dict:
    booking = bill.booking
    latest_item = bill.runsheet_items[-1] if bill.runsheet_items else None
    latest_runsheet = latest_item.runsheet if latest_item else None

    dispatched_at = latest_runsheet.dispatched_at if latest_runsheet else None
    pod_received_at = bill.pod_received_at
    booking_created_at = booking.created_at if booking else bill.created_at

    # Determine exceptional return/undelivered status from actual CargoFlow fields
    return_status = bill.bill_return_status or ""
    is_returned_exception = (
        bill.delivery_status == "In Warehouse"
        and (
            "Undelivered" in return_status
            or "Failed" in return_status
            or (latest_item is not None and latest_item.delivery_status in ("Undelivered", "Returned to Godown", "Failed"))
        )
    )

    if bill.delivery_status == "Delivered":
        current_status = "Delivered"
        status_category = "delivered"
        timeline = [
            {
                "key": "booking_created",
                "label": "Booking Created",
                "description": "Transport booking and LR bill recorded.",
                "status": "completed",
                "timestamp": _format_iso(booking_created_at),
            },
            {
                "key": "in_godown",
                "label": "In Godown",
                "description": "Goods staged in warehouse for dispatch.",
                "status": "completed",
                "timestamp": _format_iso(bill.created_at),
            },
            {
                "key": "dispatched",
                "label": "Dispatched / In Transit",
                "description": "Shipment assigned to a dispatch runsheet.",
                "status": "completed",
                "timestamp": _format_iso(dispatched_at),
            },
            {
                "key": "delivered",
                "label": "Delivered",
                "description": "Shipment delivered to consignee.",
                "status": "completed",
                "timestamp": _format_iso(pod_received_at or (latest_runsheet.completed_at if latest_runsheet else None)),
            },
        ]
    elif bill.delivery_status == "Dispatched":
        current_status = "Dispatched / In Transit"
        status_category = "dispatched"
        timeline = [
            {
                "key": "booking_created",
                "label": "Booking Created",
                "description": "Transport booking and LR bill recorded.",
                "status": "completed",
                "timestamp": _format_iso(booking_created_at),
            },
            {
                "key": "in_godown",
                "label": "In Godown",
                "description": "Goods staged in warehouse for dispatch.",
                "status": "completed",
                "timestamp": _format_iso(bill.created_at),
            },
            {
                "key": "dispatched",
                "label": "Dispatched / In Transit",
                "description": "Shipment is currently out for delivery.",
                "status": "current",
                "timestamp": _format_iso(dispatched_at),
            },
            {
                "key": "delivered",
                "label": "Delivered",
                "description": "Awaiting delivery confirmation.",
                "status": "pending",
                "timestamp": None,
            },
        ]
    elif is_returned_exception:
        current_status = "Returned to Godown"
        status_category = "returned"
        timeline = [
            {
                "key": "booking_created",
                "label": "Booking Created",
                "description": "Transport booking and LR bill recorded.",
                "status": "completed",
                "timestamp": _format_iso(booking_created_at),
            },
            {
                "key": "in_godown",
                "label": "In Godown",
                "description": "Goods staged in warehouse.",
                "status": "completed",
                "timestamp": _format_iso(bill.created_at),
            },
            {
                "key": "dispatched",
                "label": "Dispatched / In Transit",
                "description": "Previous dispatch attempt recorded.",
                "status": "completed",
                "timestamp": _format_iso(dispatched_at),
            },
            {
                "key": "returned",
                "label": "Returned to Godown",
                "description": "Shipment returned to warehouse and awaiting re-dispatch.",
                "status": "exception",
                "timestamp": _format_iso(latest_runsheet.completed_at if latest_runsheet else None),
            },
        ]
    else:
        current_status = "In Godown"
        status_category = "warehouse"
        timeline = [
            {
                "key": "booking_created",
                "label": "Booking Created",
                "description": "Transport booking and LR bill recorded.",
                "status": "completed",
                "timestamp": _format_iso(booking_created_at),
            },
            {
                "key": "in_godown",
                "label": "In Godown",
                "description": "Shipment is in warehouse awaiting dispatch.",
                "status": "current",
                "timestamp": _format_iso(bill.created_at),
            },
            {
                "key": "dispatched",
                "label": "Dispatched / In Transit",
                "description": "Pending dispatch assignment.",
                "status": "pending",
                "timestamp": None,
            },
            {
                "key": "delivered",
                "label": "Delivered",
                "description": "Pending delivery.",
                "status": "pending",
                "timestamp": None,
            },
        ]

    timestamps = [
        ts
        for ts in (
            pod_received_at,
            latest_runsheet.completed_at if latest_runsheet else None,
            dispatched_at,
            bill.created_at,
            booking_created_at,
        )
        if ts is not None
    ]
    last_updated = max(timestamps) if timestamps else None

    destination_parts = [p for p in (booking.delivery_area if booking else None, booking.destination_city if booking else None) if p]
    destination = ", ".join(destination_parts) if destination_parts else None

    return {
        "bill_number": bill.bill_number,
        "current_status": current_status,
        "status_category": status_category,
        "booking_date": booking.booking_date.isoformat() if booking and booking.booking_date else None,
        "destination": destination,
        "last_updated": _format_iso(last_updated),
        "timeline": timeline,
    }


@router.get("/track")
def track_shipment_public(
    request: Request,
    bill_number: str = Query(..., min_length=1, max_length=60, description="Transport bill number"),
    db: Session = Depends(get_db),
):
    """
    Public unauthenticated shipment tracking lookup.
    Returns only non-sensitive operational status and timeline stages.
    """
    _enforce_rate_limit(request)

    normalized = bill_number.strip().upper()
    if not BILL_NUMBER_PATTERN.match(normalized):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid transport bill number.",
        )

    bill = (
        db.query(models.Bill)
        .options(
            joinedload(models.Bill.booking),
            joinedload(models.Bill.runsheet_items).joinedload(models.RunsheetItem.runsheet),
        )
        .filter(models.Bill.bill_number == normalized)
        .first()
    )

    if not bill:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No shipment found for that transport bill number. Please verify the number and try again.",
        )

    return _build_tracking_payload(bill)
