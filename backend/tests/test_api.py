import pytest
import time
from decimal import Decimal
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal
from app.services.seed_data import seed_initial_data

@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_data(db)
    with TestClient(app) as c:
        yield c

def test_health_check(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"

def test_auth_login(client):
    r = client.post("/api/auth/login", json={"email": "admin@cargoflow.com", "password": "admin123"})
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert data["user"]["role"] == "admin"

def test_dashboard_summary(client):
    r = client.get("/api/reports/summary")
    assert r.status_code == 200
    data = r.json()
    assert data["customers"] >= 3
    assert data["bookings"] >= 5
    assert float(data["total_freight"]) > 0

def test_customer_creation_and_search(client):
    # Search existing
    r = client.get("/api/customers?q=Sharma")
    assert r.status_code == 200
    assert len(r.json()) >= 1
    
    # Create new
    ts = int(time.time() * 1000) % 100000000
    new_cus = {
        "name": f"Kailash Transport Traders {ts}",
        "customer_type": "Corporate",
        "mobile": f"98{ts:08d}",
        "email": f"kailash_{ts}@logistics.in",
        "gst_number": "27AAECK1234F1Z1",
        "credit_limit": 200000.0,
        "addresses": [
            {
                "label": "Depot 1",
                "address_line": "Gala 101, Indian Corporation Compound",
                "city": "Bhiwandi",
                "area": "Mankoli",
                "postal_code": "421302",
                "is_default": True
            }
        ]
    }
    r2 = client.post("/api/customers", json=new_cus)
    assert r2.status_code == 200
    assert r2.json()["customer_code"].startswith("CUS-")

def test_booking_and_bill_generation(client):
    # Get a customer
    customers = client.get("/api/customers").json()
    cus_id = customers[0]["id"]
    
    payload = {
        "booking_party_id": cus_id,
        "sender_name": customers[0]["name"],
        "receiver_name": "Sunrise Mart",
        "receiver_mobile": "9811223399",
        "delivery_address": "Shop 7, Main Market, Mulund West",
        "destination_city": "Mumbai",
        "delivery_area": "Mulund",
        "goods_description": "Stationery & Notebooks",
        "quantity": 15,
        "weight_kg": 180.0,
        "basic_freight": 1700.0,
        "loading_charges": 200.0,
        "delivery_charges": 100.0,
        "freight": 2000.0,
        "payment_terms": "To Pay",
        "payer_name": "Sunrise Mart"
    }
    r = client.post("/api/bookings", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["booking_number"].startswith("BK-")
    assert data["bill_number"].startswith("CF-")
    
    # Verify PDF generation
    bill_no = data["bill_number"]
    pdf_res = client.get(f"/api/bills/{bill_no}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")

def test_warehouse_inventory(client):
    r = client.get("/api/warehouse/inventory")
    assert r.status_code == 200
    data = r.json()
    assert "summary" in data
    assert "areas_summary" in data
    assert "inventory" in data

def test_dispatch_runsheet_and_challan_pdf(client):
    # Find bills in warehouse
    bills = client.get("/api/bills?delivery_status=In Warehouse").json()
    assert len(bills) > 0
    bill_ids = [bills[0]["id"]]
    
    payload = {
        "vehicle_number": "MH-04-GP-8841",
        "driver_name": "Ramesh Yadav",
        "driver_mobile": "9822114455",
        "route_area": bills[0]["area"],
        "bill_ids": bill_ids,
        "notes": "Morning express delivery"
    }
    r = client.post("/api/dispatch/runsheets", json=payload)
    assert r.status_code == 200
    rs_data = r.json()
    assert rs_data["runsheet_number"].startswith("DRS-")
    
    # Download Runsheet PDF
    rs_id = rs_data["runsheet_id"]
    pdf_r = client.get(f"/api/dispatch/runsheets/{rs_id}/pdf")
    assert pdf_r.status_code == 200
    assert pdf_r.content.startswith(b"%PDF")

def test_bill_return_reconciliation_and_payment(client):
    # Pick a dispatched bill
    bills = client.get("/api/bills?delivery_status=Dispatched").json()
    assert len(bills) > 0
    bill = bills[0]
    
    # Driver returns bill with POD and collects payment
    out_val = float(bill["outstanding"])
    payload = {
        "bill_id": bill["id"],
        "delivery_status": "Delivered",
        "pod_collected": True,
        "receiver_name": "Manager In-charge",
        "remarks": "Received with official store stamp",
        "payment_amount": out_val if out_val > 0 else 0,
        "payment_method": "Cash"
    }
    r = client.post(f"/api/returns/reconcile/{bill['bill_number']}", json=payload)
    assert r.status_code == 200
    assert r.json()["delivery_status"] == "Delivered"
    assert r.json()["bill_return_status"] == "Returned (POD Verified)"

def test_cashier_verification_and_receipt_pdf(client):
    col = client.get("/api/payments/collections-summary").json()
    payments = col["payments"]
    assert len(payments) > 0
    
    # Find a payment pending verification or verify first payment
    p_id = payments[0]["id"]
    r = client.post(f"/api/payments/{p_id}/verify-cash", json={
        "verified_by": "Pooja Sharma (Cashier)",
        "notes": "Cash counted and verified in drawer"
    })
    assert r.status_code == 200
    
    # Download Receipt PDF
    rcp_pdf = client.get(f"/api/payments/{p_id}/receipt-pdf")
    assert rcp_pdf.status_code == 200
    assert rcp_pdf.content.startswith(b"%PDF")

def test_reports_and_aging(client):
    r_aging = client.get("/api/reports/aging")
    assert r_aging.status_code == 200
    assert "total" in r_aging.json()
    
    r_areas = client.get("/api/reports/areas")
    assert r_areas.status_code == 200
    assert isinstance(r_areas.json(), list)

def test_audit_logs(client):
    r = client.get("/api/audit/logs")
    assert r.status_code == 200
    logs = r.json()
    assert len(logs) > 0
    assert "action" in logs[0]

def test_multi_goods_booking_and_goods_catalog(client):
    # Test goods library endpoint
    r_goods = client.get("/api/goods")
    assert r_goods.status_code == 200
    assert isinstance(r_goods.json(), list)

    # Get a customer
    customers = client.get("/api/customers").json()
    cus_id = customers[0]["id"]

    # Multi-goods booking with optional weight
    payload = {
        "booking_party_id": cus_id,
        "sender_name": "Multi Goods Merchant",
        "receiver_name": "General Provision Store",
        "delivery_address": "Shop 99, Market Yard",
        "destination_city": "Mumbai",
        "delivery_area": "Vashi",
        "items": [
            {
                "goods_name": "Biscuits Cartons",
                "package_type": "Carton",
                "quantity": 10,
                "item_rate": 100.0,
                "total_amount": 1000.0
            },
            {
                "goods_name": "Cooking Oil Cans",
                "package_type": "Drum",
                "quantity": 5,
                "item_rate": 200.0,
                "total_amount": 1000.0
            }
        ],
        "weight_kg": None, # Weight is optional
        "basic_freight": 2000.0,
        "loading_charges": 150.0,
        "delivery_charges": 50.0,
        "freight": 2200.0,
        "payment_terms": "To Pay",
        "payer_name": "General Provision Store"
    }
    r = client.post("/api/bookings", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["total_packages"] == 15
    assert data["total_amount"] == 2200.0

def test_report_insights(client):
    r = client.get("/api/reports/insights")
    assert r.status_code == 200
    data = r.json()
    assert "daily_revenue" in data
    assert "payment_methods" in data
    assert "top_areas" in data
    assert "key_insights" in data
    assert len(data["key_insights"]) >= 1

def test_customer_without_mobile_email_and_summary(client):
    ts = int(time.time() * 1000) % 100000000
    c1 = {
        "name": f"Walkin Trader A {ts}",
        "customer_type": "Shop",
        "mobile": "",
        "email": "",
        "addresses": [{"label": "Shop", "address_line": "Lane 1", "city": "Mumbai", "area": "Vashi", "is_default": True}]
    }
    c2 = {
        "name": f"Walkin Trader B {ts}",
        "customer_type": "Shop",
        "mobile": None,
        "email": None,
        "addresses": [{"label": "Shop", "address_line": "Lane 2", "city": "Mumbai", "area": "Nerul", "is_default": True}]
    }
    r1 = client.post("/api/customers", json=c1)
    r2 = client.post("/api/customers", json=c2)
    assert r1.status_code == 200
    assert r2.status_code == 200
    cid = r1.json()["id"]

    # Add second address
    ra = client.post(f"/api/customers/{cid}/addresses", json={
        "label": "Godown 2",
        "address_line": "Plot 44, Turbhe",
        "city": "Mumbai",
        "area": "Turbhe",
        "is_default": False
    })
    assert ra.status_code == 200

    # Check summary
    rs = client.get(f"/api/customers/{cid}/summary")
    assert rs.status_code == 200
    assert rs.json()["customer_code"].startswith("CUS-")
    assert "outstanding_balance" in rs.json()

def test_dispatch_returns_summary_and_operational_metrics(client):
    rd = client.get("/api/returns/dispatches")
    assert rd.status_code == 200
    assert isinstance(rd.json(), list)

    rs = client.get("/api/reports/summary")
    assert rs.status_code == 200
    s = rs.json()
    for key in ["active_dispatches", "ready_for_dispatch_bills", "bills_awaiting_reconciliation", "pending_cash_count"]:
        assert key in s

def test_omitted_other_charges_not_inflated_and_adds_up(client):
    customers = client.get("/api/customers").json()
    cus_id = customers[0]["id"]
    payload = {
        "booking_party_id": cus_id,
        "sender_name": "Exact Charge Sender",
        "receiver_name": "Patna Mart",
        "delivery_address": "Kankarbagh Main Rd",
        "destination_city": "Patna, Bihar",
        "delivery_area": "Kankarbagh",
        "items": [{"goods_name": "Hardware", "package_type": "Box", "quantity": 4, "item_rate": 250.0, "total_amount": 1000.0}],
        "basic_freight": 1000.0,
        "loading_charges": 0.0,
        "delivery_charges": 0.0,
        "freight": 1000.0,
        "payment_terms": "To Pay",
        "payer_name": "Patna Mart"
    }
    r = client.post("/api/bookings", json=payload)
    assert r.status_code == 200
    bill_no = r.json()["bill_number"]
    assert r.json()["total_amount"] == 1000.0
    detail = client.get(f"/api/bills/{bill_no}").json()
    assert detail["booking"]["loading_charges"] == 0.0
    assert detail["booking"]["delivery_charges"] == 0.0
    assert detail["total_freight"] == 1000.0

def test_cascading_locations_and_auto_save(client):
    r_bihar = client.get("/api/locations?state=Bihar")
    assert r_bihar.status_code == 200
    locs = r_bihar.json()
    assert any(l["district"] == "Patna" for l in locs)

    ts = int(time.time() * 1000) % 100000
    r_new = client.post("/api/locations", json={"state": "Bihar", "district": "Patna", "place": f"Bihta Hub {ts}"})
    assert r_new.status_code == 200
    assert r_new.json()["state"] == "Bihar"

def test_role_based_access_control(client):
    driver_login = client.post("/api/auth/login", json={"email": "driver@cargoflow.com", "password": "driver123"})
    assert driver_login.status_code == 200
    d_tok = driver_login.json()["access_token"]
    d_headers = {"Authorization": f"Bearer {d_tok}"}

    # Driver cannot create customer
    r_cust = client.post("/api/customers", json={"name": "Blocked", "addresses": []}, headers=d_headers)
    assert r_cust.status_code == 403

    # Booking clerk cannot verify cashier drawer or list staff
    clerk_login = client.post("/api/auth/login", json={"email": "booking@cargoflow.com", "password": "clerk123"})
    assert clerk_login.status_code == 200
    c_headers = {"Authorization": f"Bearer {clerk_login.json()['access_token']}"}
    r_users = client.get("/api/auth/users", headers=c_headers)
    assert r_users.status_code == 403

    # Admin can list staff
    admin_login = client.post("/api/auth/login", json={"email": "admin@cargoflow.com", "password": "admin123"})
    a_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    assert client.get("/api/auth/users", headers=a_headers).status_code == 200
