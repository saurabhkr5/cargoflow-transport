from datetime import date, datetime, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session
from app.models import User, Customer, CustomerAddress, Vehicle, Booking, Bill, Payment, DispatchRunsheet, RunsheetItem, AuditLog, GoodItemMaster, LocationMaster
from app.core.security import get_password_hash


def _seed_locations_and_roles(db: Session):
    # Ensure driver account exists even on existing DBs
    if not db.query(User).filter(User.email == "driver@cargoflow.com").first():
        db.add(User(
            name="Ramesh Yadav (Driver)",
            email="driver@cargoflow.com",
            password_hash=get_password_hash("driver123"),
            role="driver",
            phone="9822114455"
        ))
        db.commit()

    # Seed Indian State -> District -> Place catalog if empty
    if not db.query(LocationMaster).first():
        seed_locs = [
            # Bihar
            ("Bihar", "Patna", "Kankarbagh"), ("Bihar", "Patna", "Boring Road"), ("Bihar", "Patna", "Danapur"), ("Bihar", "Patna", "Fatuha"), ("Bihar", "Patna", "Patna City"), ("Bihar", "Patna", "Bihta"),
            ("Bihar", "Gaya", "Bodh Gaya"), ("Bihar", "Gaya", "Tekari"), ("Bihar", "Gaya", "Sherghati"), ("Bihar", "Gaya", "Gaya Junction Market"),
            ("Bihar", "Muzaffarpur", "Motijheel"), ("Bihar", "Muzaffarpur", "Kanti"), ("Bihar", "Muzaffarpur", "Mithanpura"), ("Bihar", "Muzaffarpur", "Bhagwanpur"),
            ("Bihar", "Bhagalpur", "Tilkamanjhi"), ("Bihar", "Bhagalpur", "Sultanganj"), ("Bihar", "Bhagalpur", "Naugachhia"), ("Bihar", "Bhagalpur", "Kahalgaon"),
            ("Bihar", "Darbhanga", "Laheriasarai"), ("Bihar", "Darbhanga", "Donar"), ("Bihar", "Darbhanga", "Benipur"),
            ("Bihar", "Purnia", "Line Bazar"), ("Bihar", "Purnia", "Gulabbagh"), ("Bihar", "Purnia", "Banmankhi"),
            ("Bihar", "Begusarai", "Barauni"), ("Bihar", "Begusarai", "Subhash Chowk"), ("Bihar", "Begusarai", "Teghra"),
            ("Bihar", "Samastipur", "Dalsinghsarai"), ("Bihar", "Samastipur", "Rosera"), ("Bihar", "Samastipur", "Tajpur"),
            ("Bihar", "Nalanda", "Bihar Sharif"), ("Bihar", "Nalanda", "Rajgir"), ("Bihar", "Nalanda", "Hilsa"),
            ("Bihar", "Saran", "Chhapra"), ("Bihar", "Saran", "Sonpur"), ("Bihar", "Saran", "Marhaura"),
            ("Bihar", "Rohtas", "Sasaram"), ("Bihar", "Rohtas", "Dehri On Sone"), ("Bihar", "Rohtas", "Bikramganj"),
            # Maharashtra
            ("Maharashtra", "Mumbai", "Vashi"), ("Maharashtra", "Mumbai", "Ghatkopar"), ("Maharashtra", "Mumbai", "Andheri"), ("Maharashtra", "Mumbai", "Mulund"),
            ("Maharashtra", "Thane", "Bhiwandi"), ("Maharashtra", "Thane", "Wagle Estate"), ("Maharashtra", "Thane", "Majiwada"), ("Maharashtra", "Thane", "Kalyan"),
            ("Maharashtra", "Pune", "Chakan"), ("Maharashtra", "Pune", "Pimpri-Chinchwad"), ("Maharashtra", "Pune", "Hadapsar"),
            # Delhi
            ("Delhi", "New Delhi", "Okhla Industrial Area"), ("Delhi", "North Delhi", "Azadpur Mandi"), ("Delhi", "East Delhi", "Patparganj"),
            # Uttar Pradesh
            ("Uttar Pradesh", "Lucknow", "Transport Nagar"), ("Uttar Pradesh", "Lucknow", "Alambagh"), ("Uttar Pradesh", "Varanasi", "Lahartara"), ("Uttar Pradesh", "Kanpur", "Transport Nagar"), ("Uttar Pradesh", "Gautam Buddha Nagar", "Noida Sector 63"),
            # Jharkhand
            ("Jharkhand", "Ranchi", "Kokar"), ("Jharkhand", "Ranchi", "Upper Bazar"), ("Jharkhand", "East Singhbhum", "Jamshedpur"), ("Jharkhand", "Dhanbad", "Bank More"),
            # West Bengal
            ("West Bengal", "Kolkata", "Burrabazar"), ("West Bengal", "Howrah", "Sankrail"), ("West Bengal", "Darjeeling", "Siliguri"),
            # Gujarat
            ("Gujarat", "Ahmedabad", "Narol"), ("Gujarat", "Surat", "Pandesara"), ("Gujarat", "Vadodara", "Makarpura"),
        ]
        for st, dt, pl in seed_locs:
            db.add(LocationMaster(state=st, district=dt, place=pl))
        db.commit()


def seed_initial_data(db: Session):
    _seed_locations_and_roles(db)
    # Check if already seeded
    if db.query(User).filter(User.email == "admin@cargoflow.com").first():
        return

    # 1. Users
    admin_user = User(
        name="Admin Operations",
        email="admin@cargoflow.com",
        password_hash=get_password_hash("admin123"),
        role="admin",
        phone="9876543210"
    )
    clerk_user = User(
        name="Sunil Verma (Booking)",
        email="booking@cargoflow.com",
        password_hash=get_password_hash("clerk123"),
        role="booking_clerk",
        phone="9876543211"
    )
    cashier_user = User(
        name="Pooja Sharma (Accounts)",
        email="cashier@cargoflow.com",
        password_hash=get_password_hash("cashier123"),
        role="cashier",
        phone="9876543212"
    )
    db.add_all([admin_user, clerk_user, cashier_user])
    db.flush()

    # 2. Vehicles
    v1 = Vehicle(vehicle_number="MH-04-GP-8841", vehicle_type="Tata 407 (3.5T)", driver_name="Ramesh Yadav", driver_mobile="9822114455")
    v2 = Vehicle(vehicle_number="MH-04-KF-1029", vehicle_type="Eicher Pro 17ft", driver_name="Gurmeet Singh", driver_mobile="9811447788")
    v3 = Vehicle(vehicle_number="MH-04-BB-5620", vehicle_type="Mahindra Bolero Maxi", driver_name="Santosh Patil", driver_mobile="9766554433")
    db.add_all([v1, v2, v3])
    db.flush()

    # 2b. Default Goods Master
    g1 = GoodItemMaster(item_name="Grocery & FMCG", package_type="Carton", default_rate=Decimal("120.00"), description="Packaged food, oils, snacks")
    g2 = GoodItemMaster(item_name="Hardware & Spares", package_type="Box", default_rate=Decimal("250.00"), description="GI fittings, tools, parts")
    g3 = GoodItemMaster(item_name="Textile & Garments", package_type="Bale", default_rate=Decimal("350.00"), description="Cloth bundles and apparel")
    g4 = GoodItemMaster(item_name="Medicines & Pharma", package_type="Carton", default_rate=Decimal("200.00"), description="Pharmaceutical supplies")
    g5 = GoodItemMaster(item_name="Rice & Grain Bags", package_type="Bag", default_rate=Decimal("100.00"), description="50kg grain bags")
    db.add_all([g1, g2, g3, g4, g5])
    db.flush()

    # 3. Customers
    c1 = Customer(
        customer_code="CUS-2401-001",
        name="Sharma Traders Pvt Ltd",
        customer_type="Company",
        mobile="9820011223",
        email="orders@sharmatraders.in",
        gst_number="27AABCS1429B1Z8",
        credit_limit=Decimal("150000.00"),
        notes="Primary consignor for FMCG and confectionery."
    )
    c1.addresses = [
        CustomerAddress(label="Main Warehouse", address_line="Plot 45, MIDC Industrial Area", city="Thane", area="Wagle Estate", postal_code="400604", is_default=True)
    ]

    c2 = Customer(
        customer_code="CUS-2401-002",
        name="Balaji Hardware & Electricals",
        customer_type="Shop",
        mobile="9833445566",
        email="balaji.hw@gmail.com",
        gst_number="27AAEFB2948C1ZT",
        credit_limit=Decimal("80000.00"),
        notes="Daily hardware spare distribution."
    )
    c2.addresses = [
        CustomerAddress(label="Retail Store", address_line="Shop 12, LBS Marg, Ghatkopar West", city="Mumbai", area="Ghatkopar", postal_code="400086", is_default=True)
    ]

    c3 = Customer(
        customer_code="CUS-2401-003",
        name="Apex Pharma Distributors",
        customer_type="Corporate",
        mobile="9811223344",
        email="logistics@apexpharma.com",
        gst_number="27AACCA9988D1Z2",
        credit_limit=Decimal("300000.00"),
        notes="Corporate billing monthly cycle."
    )
    c3.addresses = [
        CustomerAddress(label="Central Depot", address_line="Gala 8, Bhiwandi Logistics Park", city="Bhiwandi", area="Mankoli", postal_code="421302", is_default=True)
    ]
    
    db.add_all([c1, c2, c3])
    db.flush()

    # 4. Realistic Bookings and Bills
    seed_bookings_data = [
        {
            "num": "BK-2026-000101",
            "bill_num": "CF-2026-000101",
            "cust": c1,
            "sender": "Sharma Traders Pvt Ltd",
            "receiver": "Pooja Supermarket",
            "rec_mob": "9819922334",
            "addr": "Station Road, Near Jain Temple",
            "city": "Navi Mumbai",
            "area": "Vashi",
            "goods": "FMCG Grocery cartons",
            "qty": 35,
            "wt": Decimal("420.00"),
            "freight": Decimal("3850.00"),
            "terms": "To Pay",
            "payer": "Pooja Supermarket",
            "del_stat": "Delivered",
            "ret_stat": "Returned (POD Verified)",
            "pay_stat": "Fully Paid",
            "paid": Decimal("3850.00"),
            "days_ago": 3
        },
        {
            "num": "BK-2026-000102",
            "bill_num": "CF-2026-000102",
            "cust": c2,
            "sender": "Balaji Hardware",
            "receiver": "Metro Construction Works",
            "rec_mob": "9702233445",
            "addr": "Site Office, Sector 19, Palm Beach Rd",
            "city": "Navi Mumbai",
            "area": "Nerul",
            "goods": "GI Pipes and Brass fittings",
            "qty": 18,
            "wt": Decimal("680.00"),
            "freight": Decimal("5400.00"),
            "terms": "To Pay",
            "payer": "Metro Construction Works",
            "del_stat": "Delivered",
            "ret_stat": "Returned (POD Verified)",
            "pay_stat": "Partially Paid",
            "paid": Decimal("3000.00"),
            "days_ago": 2
        },
        {
            "num": "BK-2026-000103",
            "bill_num": "CF-2026-000103",
            "cust": c3,
            "sender": "Apex Pharma Distributors",
            "receiver": "Sanjivani Hospital Chemist",
            "rec_mob": "9930044556",
            "addr": "Ground Floor, Sanjivani Hospital Bldg",
            "city": "Thane",
            "area": "Majiwada",
            "goods": "Insulin & Medical Cold cartons",
            "qty": 12,
            "wt": Decimal("110.00"),
            "freight": Decimal("2400.00"),
            "terms": "Paid",
            "payer": "Apex Pharma Distributors",
            "del_stat": "Dispatched",
            "ret_stat": "With Driver",
            "pay_stat": "Fully Paid",
            "paid": Decimal("2400.00"),
            "days_ago": 1
        },
        {
            "num": "BK-2026-000104",
            "bill_num": "CF-2026-000104",
            "cust": c1,
            "sender": "Sharma Traders Pvt Ltd",
            "receiver": "Mahalaxmi Provision Store",
            "rec_mob": "9820556677",
            "addr": "Shop 4, Gandhi Chowk, Kalyan West",
            "city": "Thane",
            "area": "Kalyan",
            "goods": "Premium Basmati Rice bags",
            "qty": 50,
            "wt": Decimal("1250.00"),
            "freight": Decimal("6250.00"),
            "terms": "To Pay",
            "payer": "Mahalaxmi Provision Store",
            "del_stat": "In Warehouse",
            "ret_stat": "In Office",
            "pay_stat": "Unpaid",
            "paid": Decimal("0.00"),
            "days_ago": 0
        },
        {
            "num": "BK-2026-000105",
            "bill_num": "CF-2026-000105",
            "cust": c2,
            "sender": "Balaji Hardware",
            "receiver": "Modern Sanitary Ware",
            "rec_mob": "9819123456",
            "addr": "Opposite Railway Station, Dombivli East",
            "city": "Thane",
            "area": "Dombivli",
            "goods": "Ceramic basins and brass taps",
            "qty": 22,
            "wt": Decimal("490.00"),
            "freight": Decimal("4200.00"),
            "terms": "To Pay",
            "payer": "Modern Sanitary Ware",
            "del_stat": "In Warehouse",
            "ret_stat": "In Office",
            "pay_stat": "Unpaid",
            "paid": Decimal("0.00"),
            "days_ago": 0
        }
    ]

    bills_created = []

    for item in seed_bookings_data:
        bk_date = date.today() - timedelta(days=item["days_ago"])
        bk = Booking(
            booking_number=item["num"],
            booking_date=bk_date,
            booking_party_id=item["cust"].id,
            sender_name=item["sender"],
            receiver_name=item["receiver"],
            receiver_mobile=item["rec_mob"],
            delivery_address=item["addr"],
            destination_city=item["city"],
            delivery_area=item["area"],
            goods_description=item["goods"],
            quantity=item["qty"],
            weight_kg=item["wt"],
            basic_freight=item["freight"] * Decimal("0.85"),
            loading_charges=item["freight"] * Decimal("0.10"),
            delivery_charges=item["freight"] * Decimal("0.05"),
            freight=item["freight"],
            payment_terms=item["terms"],
            payer_name=item["payer"],
            status=item["del_stat"]
        )
        db.add(bk)
        db.flush()

        bill = Bill(
            bill_number=item["bill_num"],
            booking_id=bk.id,
            total_freight=item["freight"],
            paid_amount=item["paid"],
            payment_status=item["pay_stat"],
            delivery_status=item["del_stat"],
            bill_return_status=item["ret_stat"],
            lifecycle_status="Closed" if item["pay_stat"] == "Fully Paid" and item["del_stat"] == "Delivered" else "Active",
            pod_received_at=datetime.utcnow() - timedelta(days=item["days_ago"]) if "Returned" in item["ret_stat"] else None,
            pod_receiver_name=item["receiver"] + " (Stamp & Sign)" if "Returned" in item["ret_stat"] else None,
            pod_remarks="Goods received in sealed condition. Verified." if "Returned" in item["ret_stat"] else None
        )
        db.add(bill)
        db.flush()
        bills_created.append(bill)

        # Payments
        if item["paid"] > 0:
            pm = Payment(
                bill_id=bill.id,
                amount=item["paid"],
                payment_method="Cash" if item["terms"] == "To Pay" else "Bank Transfer",
                transaction_ref="TRX-INIT-001" if item["terms"] != "To Pay" else None,
                collected_by="Ramesh Yadav (Driver)" if item["terms"] == "To Pay" else "Sunil Verma (Clerk)",
                collected_at=datetime.utcnow() - timedelta(days=item["days_ago"]),
                cash_submitted=True,
                cash_verified=True if item["pay_stat"] == "Fully Paid" else False,
                verified_by="Pooja Sharma (Cashier)" if item["pay_stat"] == "Fully Paid" else None,
                verified_at=datetime.utcnow() if item["pay_stat"] == "Fully Paid" else None
            )
            db.add(pm)

    # 5. Create a sample Dispatch Runsheet for Bill #3
    rs = DispatchRunsheet(
        runsheet_number="DRS-2026-00001",
        date=date.today(),
        vehicle_number=v1.vehicle_number,
        driver_name=v1.driver_name,
        driver_mobile=v1.driver_mobile,
        route_area="Majiwada - Thane West",
        status="Dispatched",
        notes="Urgent cold-chain hospital consignment dispatch."
    )
    db.add(rs)
    db.flush()

    rs_item = RunsheetItem(
        runsheet_id=rs.id,
        bill_id=bills_created[2].id,
        delivery_status="Out for Delivery",
        pod_collected=False,
        remarks="Handle with care"
    )
    db.add(rs_item)

    # 6. Audit Logs
    audit = AuditLog(
        entity_type="System",
        entity_id="SETUP-001",
        action="INITIALIZED",
        user_name="System Seeder",
        details="CargoFlow Enterprise core initialized with baseline master data, vehicles, and active bills."
    )
    db.add(audit)

    db.commit()
