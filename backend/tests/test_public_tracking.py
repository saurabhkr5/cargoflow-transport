import time
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database import Base, engine, SessionLocal
from app.services.seed_data import seed_initial_data
from app.routers.tracking import reset_rate_limiter, RATE_LIMIT_MAX_REQUESTS

FORBIDDEN_PRIVATE_KEYS = {
    "id",
    "booking_id",
    "booking_party_id",
    "customer_id",
    "sender_name",
    "sender_mobile",
    "receiver_name",
    "receiver_mobile",
    "delivery_address",
    "payer_name",
    "freight",
    "total_freight",
    "paid_amount",
    "payment_status",
    "payment_terms",
    "driver_name",
    "driver_mobile",
    "vehicle_number",
    "pod_receiver_name",
    "pod_remarks",
}


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_data(db)
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def clear_limiter():
    reset_rate_limiter()
    yield
    reset_rate_limiter()


def _assert_no_private_data(payload: dict):
    assert FORBIDDEN_PRIVATE_KEYS.isdisjoint(payload.keys())
    for step in payload.get("timeline", []):
        assert FORBIDDEN_PRIVATE_KEYS.isdisjoint(step.keys())


def test_track_bill_in_godown(client):
    customers = client.get("/api/customers").json()
    cus_id = customers[0]["id"]
    bk = client.post(
        "/api/bookings",
        json={
            "booking_party_id": cus_id,
            "sender_name": customers[0]["name"],
            "receiver_name": "Godown Test Receiver",
            "delivery_address": "Private Plot 12",
            "destination_city": "Thane",
            "delivery_area": "Kalyan",
            "goods_description": "Cartons",
            "quantity": 3,
            "freight": 750.0,
            "payment_terms": "To Pay",
            "payer_name": "Godown Test Receiver",
        },
    )
    assert bk.status_code == 200
    bill_number = bk.json()["bill_number"]

    r = client.get("/api/public/track", params={"bill_number": bill_number})
    assert r.status_code == 200
    data = r.json()
    _assert_no_private_data(data)
    assert data["bill_number"] == bill_number
    assert data["current_status"] == "In Godown"
    assert data["status_category"] == "warehouse"
    assert [s["status"] for s in data["timeline"]] == ["completed", "current", "pending", "pending"]


def test_track_dispatched_bill(client):
    r = client.get("/api/public/track", params={"bill_number": "cf-2026-000103"})
    assert r.status_code == 200
    data = r.json()
    _assert_no_private_data(data)
    assert data["bill_number"] == "CF-2026-000103"
    assert data["current_status"] == "Dispatched / In Transit"
    assert data["status_category"] == "dispatched"
    assert [s["status"] for s in data["timeline"]] == ["completed", "completed", "current", "pending"]


def test_track_delivered_bill(client):
    r = client.get("/api/public/track", params={"bill_number": "CF-2026-000102"})
    assert r.status_code == 200
    data = r.json()
    _assert_no_private_data(data)
    assert data["bill_number"] == "CF-2026-000102"
    assert data["current_status"] == "Delivered"
    assert data["status_category"] == "delivered"
    assert [s["status"] for s in data["timeline"]] == ["completed", "completed", "completed", "completed"]


def test_track_returned_undelivered_bill(client):
    # Create a booking, dispatch it, then mark it Undelivered via returns/checkin
    customers = client.get("/api/customers").json()
    cus_id = customers[0]["id"]
    bk = client.post(
        "/api/bookings",
        json={
            "booking_party_id": cus_id,
            "sender_name": customers[0]["name"],
            "receiver_name": "Test Receiver",
            "delivery_address": "Hidden Street 99",
            "destination_city": "Thane",
            "delivery_area": "Majiwada",
            "goods_description": "Boxes",
            "quantity": 5,
            "freight": 1000.0,
            "payment_terms": "To Pay",
            "payer_name": "Test Receiver",
        },
    )
    assert bk.status_code == 200
    bill_id = bk.json()["bill_id"]
    bill_number = bk.json()["bill_number"]

    rs = client.post(
        "/api/dispatch/runsheets",
        json={
            "vehicle_number": f"MH04TEST{int(time.time()) % 1000}",
            "driver_name": "Ramesh",
            "driver_mobile": "9800000001",
            "route_area": "Majiwada",
            "bill_ids": [bill_id],
        },
    )
    assert rs.status_code == 200

    ret = client.post(
        f"/api/returns/reconcile/{bill_number}",
        json={
            "bill_id": bill_id,
            "delivery_status": "Undelivered",
            "physical_bill_returned": True,
            "pod_collected": False,
            "remarks": "Shop closed",
        },
    )
    assert ret.status_code == 200

    track_res = client.get("/api/public/track", params={"bill_number": bill_number})
    assert track_res.status_code == 200
    data = track_res.json()
    _assert_no_private_data(data)
    assert data["current_status"] == "Returned to Godown"
    assert data["status_category"] == "returned"
    assert data["timeline"][-1]["status"] == "exception"


def test_track_invalid_and_empty_inputs(client):
    r_empty = client.get("/api/public/track", params={"bill_number": ""})
    assert r_empty.status_code == 422

    r_bad_chars = client.get("/api/public/track", params={"bill_number": "!!@@##"})
    assert r_bad_chars.status_code == 400

    r_missing = client.get("/api/public/track", params={"bill_number": "CF-9999-UNKNOWN"})
    assert r_missing.status_code == 404
    assert "No shipment found" in r_missing.json()["detail"]


def test_track_rate_limiting(client):
    for _ in range(RATE_LIMIT_MAX_REQUESTS):
        res = client.get("/api/public/track", params={"bill_number": "CF-2026-000104"})
        assert res.status_code == 200

    blocked = client.get("/api/public/track", params={"bill_number": "CF-2026-000104"})
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
