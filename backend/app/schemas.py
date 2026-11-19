from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, EmailStr, ConfigDict, Field
from typing import Optional, List

# --- Address Schemas ---
class AddressIn(BaseModel):
    label: str = "Main"
    address_line: str
    city: str
    area: str
    postal_code: Optional[str] = None
    is_default: bool = False

class AddressOut(AddressIn):
    id: int
    model_config = ConfigDict(from_attributes=True)

# --- Customer Schemas ---
class CustomerCreate(BaseModel):
    name: str
    customer_type: str = "Shop"
    mobile: Optional[str] = None
    email: Optional[EmailStr] = None
    gst_number: Optional[str] = None
    credit_limit: Decimal = Decimal("50000.00")
    notes: Optional[str] = None
    addresses: List[AddressIn] = []

class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    customer_type: Optional[str] = None
    mobile: Optional[str] = None
    email: Optional[EmailStr] = None
    gst_number: Optional[str] = None
    credit_limit: Optional[Decimal] = None
    notes: Optional[str] = None

class CustomerOut(BaseModel):
    id: int
    customer_code: str
    name: str
    customer_type: str
    mobile: Optional[str] = None
    email: Optional[str] = None
    gst_number: Optional[str] = None
    credit_limit: Decimal
    notes: Optional[str] = None
    created_at: datetime
    addresses: List[AddressOut] = []
    model_config = ConfigDict(from_attributes=True)

# --- Vehicle Schemas ---
class VehicleCreate(BaseModel):
    vehicle_number: str
    vehicle_type: str = "Tata 407 (3.5T)"
    driver_name: str
    driver_mobile: str

class VehicleOut(VehicleCreate):
    id: int
    is_active: bool
    model_config = ConfigDict(from_attributes=True)

# --- Booking Schemas ---
class BookingCreate(BaseModel):
    booking_party_id: int
    sender_name: str
    sender_mobile: Optional[str] = None
    receiver_name: str
    receiver_mobile: Optional[str] = None
    delivery_address: str
    destination_city: str
    delivery_area: str
    goods_description: str
    quantity: int = Field(ge=1, default=1)
    weight_kg: Decimal = Field(ge=0, default=Decimal("0.00"))
    
    # Financials
    basic_freight: Decimal = Field(ge=0, default=Decimal("0.00"))
    loading_charges: Decimal = Field(ge=0, default=Decimal("0.00"))
    delivery_charges: Decimal = Field(ge=0, default=Decimal("0.00"))
    freight: Decimal = Field(gt=0)
    
    payment_terms: str = "To Pay" # To Pay, Paid, Corporate Account
    payer_name: str

class BookingOut(BaseModel):
    id: int
    booking_number: str
    booking_date: date
    sender_name: str
    sender_mobile: Optional[str] = None
    receiver_name: str
    receiver_mobile: Optional[str] = None
    delivery_address: str
    destination_city: str
    delivery_area: str
    goods_description: str
    quantity: int
    weight_kg: Decimal
    basic_freight: Decimal
    loading_charges: Decimal
    delivery_charges: Decimal
    freight: Decimal
    payment_terms: str
    payer_name: str
    status: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# --- Payment Schemas ---
class PaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    collected_by: str
    payment_method: str = "Cash"
    transaction_ref: Optional[str] = None
    notes: Optional[str] = None

class PaymentVerifyIn(BaseModel):
    verified_by: str
    notes: Optional[str] = None

class PaymentOut(BaseModel):
    id: int
    bill_id: int
    amount: Decimal
    payment_method: str
    transaction_ref: Optional[str] = None
    collected_by: str
    collected_at: datetime
    notes: Optional[str] = None
    cash_submitted: bool
    cash_verified: bool
    verified_by: Optional[str] = None
    verified_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# --- Bill Schemas ---
class BillOut(BaseModel):
    id: int
    bill_number: str
    booking_id: int
    total_freight: Decimal
    paid: Decimal
    outstanding: Decimal
    payment_status: str
    delivery_status: str
    bill_return_status: str
    lifecycle_status: str
    receiver: str
    sender: str
    area: str
    city: str
    goods_description: str
    quantity: int
    weight_kg: Decimal
    payment_terms: str
    payer_name: str
    pod_received_at: Optional[datetime] = None
    pod_receiver_name: Optional[str] = None
    pod_remarks: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class BillStatusUpdate(BaseModel):
    delivery_status: Optional[str] = None
    bill_return_status: Optional[str] = None
    pod_receiver_name: Optional[str] = None
    pod_remarks: Optional[str] = None

# --- Dispatch Runsheet Schemas ---
class RunsheetItemOut(BaseModel):
    id: int
    bill_id: int
    bill_number: str
    receiver: str
    delivery_address: str
    delivery_area: str
    quantity: int
    freight: Decimal
    payment_status: str
    payment_terms: str
    delivery_status: str
    pod_collected: bool
    remarks: Optional[str] = None

class RunsheetCreate(BaseModel):
    vehicle_number: str
    driver_name: str
    driver_mobile: str
    route_area: str
    bill_ids: List[int]
    notes: Optional[str] = None

class RunsheetOut(BaseModel):
    id: int
    runsheet_number: str
    date: date
    vehicle_number: str
    driver_name: str
    driver_mobile: str
    route_area: str
    status: str
    dispatched_at: datetime
    completed_at: Optional[datetime] = None
    notes: Optional[str] = None
    total_bills: int
    total_freight: Decimal
    items: List[RunsheetItemOut] = []
    model_config = ConfigDict(from_attributes=True)

class RunsheetDeliveryUpdate(BaseModel):
    bill_id: int
    delivery_status: str # Delivered, Delivery Failed
    pod_collected: bool = True
    receiver_name: Optional[str] = None
    remarks: Optional[str] = None
    payment_amount: Optional[Decimal] = None
    payment_method: Optional[str] = "Cash"

# --- User & Auth Schemas ---
class UserLogin(BaseModel):
    email: str
    password: str

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "booking_clerk"
    phone: Optional[str] = None

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    phone: Optional[str] = None
    active: bool
    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

# --- Dashboard & Reports Schemas ---
class DashboardSummary(BaseModel):
    customers: int
    bookings: int
    bills: int
    total_freight: Decimal
    collected: Decimal
    outstanding: Decimal
    unpaid_bills: int
    partial_bills: int
    in_warehouse_bills: int
    dispatched_bills: int
    delivered_bills: int
    unreturned_bills: int
    pending_cash_verification: Decimal

class AreaPerformance(BaseModel):
    area: str
    total_shipments: int
    total_freight: Decimal
    collected: Decimal
    outstanding: Decimal

class OutstandingAging(BaseModel):
    days_0_7: Decimal
    days_8_15: Decimal
    days_16_30: Decimal
    days_30_plus: Decimal
    total: Decimal

# --- Audit Log Schemas ---
class AuditLogOut(BaseModel):
    id: int
    entity_type: str
    entity_id: str
    action: str
    user_name: str
    details: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
