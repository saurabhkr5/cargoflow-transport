from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import String, Integer, DateTime, Date, ForeignKey, Numeric, Boolean, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(40), default="booking_clerk")
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (
        UniqueConstraint("mobile", name="uq_customer_mobile"),
        UniqueConstraint("email", name="uq_customer_email")
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(180), index=True)
    customer_type: Mapped[str] = mapped_column(String(30), default="Shop")
    mobile: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    gst_number: Mapped[str | None] = mapped_column(String(30), nullable=True)
    credit_limit: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("50000.00"))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    addresses: Mapped[list["CustomerAddress"]] = relationship(back_populates="customer", cascade="all, delete-orphan")
    bookings: Mapped[list["Booking"]] = relationship(back_populates="customer")

class CustomerAddress(Base):
    __tablename__ = "customer_addresses"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"))
    label: Mapped[str] = mapped_column(String(80), default="Main")
    address_line: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(100))
    area: Mapped[str] = mapped_column(String(100))
    postal_code: Mapped[str | None] = mapped_column(String(12), nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    
    customer: Mapped[Customer] = relationship(back_populates="addresses")

class Vehicle(Base):
    __tablename__ = "vehicles"
    id: Mapped[int] = mapped_column(primary_key=True)
    vehicle_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    vehicle_type: Mapped[str] = mapped_column(String(50), default="Tata 407 (3.5T)")
    driver_name: Mapped[str] = mapped_column(String(120))
    driver_mobile: Mapped[str] = mapped_column(String(20))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

# Master Goods Library for one-click reuse
class GoodItemMaster(Base):
    __tablename__ = "goods_master"
    id: Mapped[int] = mapped_column(primary_key=True)
    item_name: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    package_type: Mapped[str] = mapped_column(String(40), default="Carton") # Carton, Bag, Box, Bundle, Drum, Case
    default_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"))
    description: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class BookingItem(Base):
    __tablename__ = "booking_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"))
    goods_name: Mapped[str] = mapped_column(String(120))
    package_type: Mapped[str] = mapped_column(String(40), default="Carton")
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    weight_kg: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    item_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"))
    description: Mapped[str | None] = mapped_column(String(200), nullable=True)
    
    booking: Mapped["Booking"] = relationship(back_populates="items")

class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    booking_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    booking_date: Mapped[date] = mapped_column(Date, default=date.today)
    booking_party_id: Mapped[int] = mapped_column(ForeignKey("customers.id"))
    sender_name: Mapped[str] = mapped_column(String(180))
    sender_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    receiver_name: Mapped[str] = mapped_column(String(180))
    receiver_mobile: Mapped[str | None] = mapped_column(String(20), nullable=True)
    delivery_address: Mapped[str] = mapped_column(String(300))
    destination_city: Mapped[str] = mapped_column(String(100))
    delivery_area: Mapped[str] = mapped_column(String(100))
    
    goods_description: Mapped[str] = mapped_column(String(300))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    weight_kg: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True, default=None) # Optional
    
    # Financial breakdown
    basic_freight: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"))
    loading_charges: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"))
    delivery_charges: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"))
    freight: Mapped[Decimal] = mapped_column(Numeric(12, 2)) # Grand total
    
    payment_terms: Mapped[str] = mapped_column(String(30), default="To Pay")
    payer_name: Mapped[str] = mapped_column(String(180))
    status: Mapped[str] = mapped_column(String(40), default="In Warehouse")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    customer: Mapped[Customer] = relationship(back_populates="bookings")
    bill: Mapped["Bill"] = relationship(back_populates="booking", uselist=False, cascade="all, delete-orphan")
    items: Mapped[list["BookingItem"]] = relationship(back_populates="booking", cascade="all, delete-orphan")

class Bill(Base):
    __tablename__ = "bills"
    id: Mapped[int] = mapped_column(primary_key=True)
    bill_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), unique=True)
    total_freight: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    paid_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"))
    
    payment_status: Mapped[str] = mapped_column(String(30), default="Unpaid")
    delivery_status: Mapped[str] = mapped_column(String(40), default="In Warehouse")
    bill_return_status: Mapped[str] = mapped_column(String(40), default="In Office")
    lifecycle_status: Mapped[str] = mapped_column(String(30), default="Active")
    
    # POD Details
    pod_received_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    pod_receiver_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pod_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    booking: Mapped[Booking] = relationship(back_populates="bill")
    payments: Mapped[list["Payment"]] = relationship(back_populates="bill", cascade="all, delete-orphan")
    runsheet_items: Mapped[list["RunsheetItem"]] = relationship(back_populates="bill")

class DispatchRunsheet(Base):
    __tablename__ = "dispatch_runsheets"
    id: Mapped[int] = mapped_column(primary_key=True)
    runsheet_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    date: Mapped[date] = mapped_column(Date, default=date.today)
    vehicle_number: Mapped[str] = mapped_column(String(40))
    driver_name: Mapped[str] = mapped_column(String(120))
    driver_mobile: Mapped[str] = mapped_column(String(20))
    route_area: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(30), default="Dispatched")
    dispatched_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    items: Mapped[list["RunsheetItem"]] = relationship(back_populates="runsheet", cascade="all, delete-orphan")

class RunsheetItem(Base):
    __tablename__ = "runsheet_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    runsheet_id: Mapped[int] = mapped_column(ForeignKey("dispatch_runsheets.id", ondelete="CASCADE"))
    bill_id: Mapped[int] = mapped_column(ForeignKey("bills.id"))
    delivery_status: Mapped[str] = mapped_column(String(40), default="Out for Delivery")
    pod_collected: Mapped[bool] = mapped_column(Boolean, default=False)
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    runsheet: Mapped[DispatchRunsheet] = relationship(back_populates="items")
    bill: Mapped[Bill] = relationship(back_populates="runsheet_items")

class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    bill_id: Mapped[int] = mapped_column(ForeignKey("bills.id"))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    payment_method: Mapped[str] = mapped_column(String(30), default="Cash")
    transaction_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    collected_by: Mapped[str] = mapped_column(String(120))
    collected_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    cash_submitted: Mapped[bool] = mapped_column(Boolean, default=False)
    cash_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verified_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    bill: Mapped[Bill] = relationship(back_populates="payments")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    entity_type: Mapped[str] = mapped_column(String(40), index=True)
    entity_id: Mapped[str] = mapped_column(String(60), index=True)
    action: Mapped[str] = mapped_column(String(60))
    user_name: Mapped[str] = mapped_column(String(120))
    details: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class LocationMaster(Base):
    __tablename__ = "locations_master"
    __table_args__ = (
        UniqueConstraint("state", "district", "place", name="uq_location_state_dist_place"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    state: Mapped[str] = mapped_column(String(80), index=True)
    district: Mapped[str] = mapped_column(String(100), index=True)
    place: Mapped[str] = mapped_column(String(120), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
