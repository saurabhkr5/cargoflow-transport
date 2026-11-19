import React, { useEffect, useState, useMemo } from 'react';
import {
  LayoutDashboard, Users, PackagePlus, ReceiptText, Warehouse, Truck,
  ClipboardCheck, Wallet, IndianRupee, BarChart3, Settings, Search,
  Bell, ArrowUpRight, Boxes, CircleAlert, CheckCircle2, Download,
  Plus, Eye, ShieldCheck, RefreshCw, X, AlertTriangle, FileText,
  UserCheck, MapPin, Calendar, Clock, Check
} from 'lucide-react';

const API = 'http://localhost:8000/api';

// --- Types ---
interface Address {
  id?: number;
  label: string;
  address_line: string;
  city: string;
  area: string;
  postal_code?: string;
  is_default: boolean;
}

interface Customer {
  id: number;
  customer_code: string;
  name: string;
  customer_type: string;
  mobile?: string;
  email?: string;
  gst_number?: string;
  credit_limit: number;
  addresses: Address[];
}

interface Bill {
  id: number;
  bill_number: string;
  booking_id: number;
  total_freight: number;
  paid: number;
  outstanding: number;
  payment_status: string;
  delivery_status: string;
  bill_return_status: string;
  lifecycle_status: string;
  receiver: string;
  sender: string;
  area: string;
  city: string;
  goods_description: string;
  quantity: number;
  weight_kg: number;
  payment_terms: string;
  payer_name: string;
  created_at: string;
  pod_receiver_name?: string;
  pod_remarks?: string;
}

interface DashboardSummary {
  customers: number;
  bookings: number;
  bills: number;
  total_freight: number;
  collected: number;
  outstanding: number;
  unpaid_bills: number;
  partial_bills: number;
  in_warehouse_bills: number;
  dispatched_bills: number;
  delivered_bills: number;
  unreturned_bills: number;
  pending_cash_verification: number;
}

interface Runsheet {
  id: number;
  runsheet_number: string;
  date: string;
  vehicle_number: string;
  driver_name: string;
  driver_mobile: string;
  route_area: string;
  status: string;
  total_bills: number;
  total_freight: number;
  items: Array<{
    id: number;
    bill_id: number;
    bill_number: string;
    receiver: string;
    delivery_address: string;
    delivery_area: string;
    quantity: number;
    freight: number;
    payment_terms: string;
    delivery_status: string;
    pod_collected: boolean;
  }>;
}

interface PaymentRecord {
  id: number;
  bill_id: number;
  bill_number: string;
  amount: number;
  payment_method: string;
  transaction_ref?: string;
  collected_by: string;
  collected_at: string;
  cash_submitted: boolean;
  cash_verified: boolean;
  verified_by?: string;
  notes?: string;
}

interface AuditLog {
  id: number;
  entity_type: string;
  entity_id: string;
  action: string;
  user_name: string;
  details: string;
  created_at: string;
}

function money(n: number | string) {
  const num = typeof n === 'string' ? parseFloat(n) : n;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num || 0);
}

const navItems = [
  ['Overview', LayoutDashboard],
  ['Customers', Users],
  ['New Booking', PackagePlus],
  ['Bill Register', ReceiptText],
  ['Warehouse', Warehouse],
  ['Dispatch', Truck],
  ['Bill Returns', ClipboardCheck],
  ['Outstanding', Wallet],
  ['Collections', IndianRupee],
  ['Reports', BarChart3]
] as const;

export default function App() {
  const [page, setPage] = useState<string>('Overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [runsheets, setRunsheets] = useState<Runsheet[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [warehouseData, setWarehouseData] = useState<any>(null);
  
  // UI Controls
  const [query, setQuery] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [activeRole, setActiveRole] = useState<'Admin' | 'Booking Clerk' | 'Cashier' | 'Driver'>('Admin');
  
  // Modals state
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [paymentModalBill, setPaymentModalBill] = useState<Bill | null>(null);
  const [podModalBill, setPodModalBill] = useState<Bill | null>(null);
  const [createRunsheetOpen, setCreateRunsheetOpen] = useState(false);
  const [runsheetSelectedBills, setRunsheetSelectedBills] = useState<number[]>([]);

  // Search & Autocomplete for Bookings
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [selectedBookingCustomer, setSelectedBookingCustomer] = useState<Customer | null>(null);

  // Initial Data Fetch
  const loadData = () => {
    fetch(`${API}/reports/summary`).then(r => r.json()).then(setSummary).catch(() => {});
    fetch(`${API}/bills`).then(r => r.json()).then(setBills).catch(() => {});
    fetch(`${API}/customers`).then(r => r.json()).then(setCustomers).catch(() => {});
    fetch(`${API}/warehouse/inventory`).then(r => r.json()).then(setWarehouseData).catch(() => {});
    fetch(`${API}/dispatch/runsheets`).then(r => r.json()).then(setRunsheets).catch(() => {});
    fetch(`${API}/payments/collections-summary`).then(r => r.json()).then(d => setPayments(d.payments || [])).catch(() => {});
    fetch(`${API}/audit/logs`).then(r => r.json()).then(setAuditLogs).catch(() => {});
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000); // 30s auto-refresh
    return () => clearInterval(interval);
  }, []);

  // Customer search debouncing
  useEffect(() => {
    if (customerSearch.trim().length < 2) {
      setCustomerSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`${API}/customers?q=${encodeURIComponent(customerSearch)}`)
        .then(r => r.json())
        .then(setCustomerSuggestions)
        .catch(() => setCustomerSuggestions([]));
    }, 200);
    return () => clearTimeout(t);
  }, [customerSearch]);

  const showNotice = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 6000);
  };

  // Filtered Bills
  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      const matchQ = !query || 
        b.bill_number.toLowerCase().includes(query.toLowerCase()) ||
        b.receiver.toLowerCase().includes(query.toLowerCase()) ||
        b.sender.toLowerCase().includes(query.toLowerCase()) ||
        b.area.toLowerCase().includes(query.toLowerCase());
      
      const matchDel = deliveryFilter === 'ALL' || b.delivery_status === deliveryFilter;
      const matchPay = paymentFilter === 'ALL' || b.payment_status === paymentFilter;
      
      return matchQ && matchDel && matchPay;
    });
  }, [bills, query, deliveryFilter, paymentFilter]);

  // Handle Customer Form Submit
  const handleCreateCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name')),
      customer_type: String(fd.get('customer_type')),
      mobile: String(fd.get('mobile') || '') || null,
      email: String(fd.get('email') || '') || null,
      gst_number: String(fd.get('gst_number') || '') || null,
      credit_limit: Number(fd.get('credit_limit')) || 50000,
      notes: String(fd.get('notes') || '') || null,
      addresses: [
        {
          label: 'Default Premises',
          address_line: String(fd.get('address_line')),
          city: String(fd.get('city')),
          area: String(fd.get('area')),
          postal_code: String(fd.get('postal_code') || '') || null,
          is_default: true
        }
      ]
    };

    try {
      const r = await fetch(`${API}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Failed to create customer');
      showNotice(`Customer ${d.name} (${d.customer_code}) created successfully.`);
      (e.target as HTMLFormElement).reset();
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Booking Form Submit
  const handleCreateBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedBookingCustomer) {
      showNotice('Please select an active customer from the search dropdown', 'error');
      return;
    }
    const fd = new FormData(e.currentTarget);
    const weight = Number(fd.get('weight_kg'));
    const freight = Number(fd.get('freight'));
    const basic = Number(fd.get('basic_freight')) || (freight * 0.85);
    const loading = Number(fd.get('loading_charges')) || (freight * 0.10);
    const delivery = Number(fd.get('delivery_charges')) || (freight * 0.05);

    const payload = {
      booking_party_id: selectedBookingCustomer.id,
      sender_name: String(fd.get('sender_name')),
      sender_mobile: String(fd.get('sender_mobile') || '') || null,
      receiver_name: String(fd.get('receiver_name')),
      receiver_mobile: String(fd.get('receiver_mobile') || '') || null,
      delivery_address: String(fd.get('delivery_address')),
      destination_city: String(fd.get('destination_city')),
      delivery_area: String(fd.get('delivery_area')),
      goods_description: String(fd.get('goods_description')),
      quantity: Number(fd.get('quantity')),
      weight_kg: weight,
      basic_freight: basic,
      loading_charges: loading,
      delivery_charges: delivery,
      freight: freight,
      payment_terms: String(fd.get('payment_terms')),
      payer_name: String(fd.get('payer_name'))
    };

    try {
      const r = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Failed to create consignment booking');
      showNotice(`Booking ${d.booking_number} generated! Transport LR: ${d.bill_number}.`);
      (e.target as HTMLFormElement).reset();
      setSelectedBookingCustomer(null);
      setCustomerSearch('');
      loadData();
      setPage('Bill Register');
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Payment Submit
  const handleRecordPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!paymentModalBill) return;
    const fd = new FormData(e.currentTarget);
    const amount = Number(fd.get('amount'));
    const payload = {
      amount: amount,
      payment_method: String(fd.get('payment_method')),
      transaction_ref: String(fd.get('transaction_ref') || '') || null,
      collected_by: `${activeRole} (${String(fd.get('collected_by'))})`,
      notes: String(fd.get('notes') || '') || null
    };

    try {
      const r = await fetch(`${API}/payments/bills/${paymentModalBill.bill_number}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Payment could not be processed');
      showNotice(`Payment of ${money(amount)} recorded for ${paymentModalBill.bill_number}!`);
      setPaymentModalBill(null);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle POD Reconciliation
  const handleReconcilePOD = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!podModalBill) return;
    const fd = new FormData(e.currentTarget);
    const payAmt = Number(fd.get('payment_amount')) || 0;

    const payload = {
      bill_id: podModalBill.id,
      delivery_status: 'Delivered',
      pod_collected: true,
      receiver_name: String(fd.get('receiver_name')),
      remarks: String(fd.get('remarks')),
      payment_amount: payAmt,
      payment_method: 'Cash'
    };

    try {
      const r = await fetch(`${API}/returns/reconcile/${podModalBill.bill_number}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'POD Reconciliation failed');
      showNotice(`Bill ${podModalBill.bill_number} reconciled with official POD!`);
      setPodModalBill(null);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Cash Verification by Cashier
  const handleVerifyCash = async (paymentId: number) => {
    try {
      const r = await fetch(`${API}/payments/${paymentId}/verify-cash`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified_by: `Pooja Sharma (${activeRole})`, notes: 'Cash counted & verified' })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Verification failed');
      showNotice(`Payment #${paymentId} cash deposit verified and settled.`);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Create Runsheet
  const handleCreateRunsheet = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (runsheetSelectedBills.length === 0) {
      showNotice('Please select at least one bill from warehouse staging', 'error');
      return;
    }
    const fd = new FormData(e.currentTarget);
    const payload = {
      vehicle_number: String(fd.get('vehicle_number')),
      driver_name: String(fd.get('driver_name')),
      driver_mobile: String(fd.get('driver_mobile')),
      route_area: String(fd.get('route_area')),
      bill_ids: runsheetSelectedBills,
      notes: String(fd.get('notes') || '') || null
    };

    try {
      const r = await fetch(`${API}/dispatch/runsheets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Dispatch failed');
      showNotice(`Runsheet ${d.runsheet_number} created with ${d.total_bills} bills dispatched!`);
      setCreateRunsheetOpen(false);
      setRunsheetSelectedBills([]);
      loadData();
      setPage('Dispatch');
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Stat Cards
  const statCards = [
    { title: 'Total Bookings', value: summary?.bookings ?? '—', sub: 'All consignments booked', icon: PackagePlus, color: 'blue' },
    { title: 'Total Freight Value', value: summary ? money(summary.total_freight) : '—', sub: 'Billed transport charges', icon: IndianRupee, color: 'purple' },
    { title: 'Cash & Bank Collected', value: summary ? money(summary.collected) : '—', sub: 'Reconciled collections', icon: CheckCircle2, color: 'green' },
    { title: 'Outstanding Balance', value: summary ? money(summary.outstanding) : '—', sub: `${summary?.unpaid_bills ?? 0} unpaid bills`, icon: CircleAlert, color: 'orange' },
  ];

  return (
    <div className="shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark">CF</div>
          <div>
            <b>CargoFlow</b>
            <small>ENTERPRISE TRANSPORT ERP</small>
          </div>
        </div>
        
        <div className="workspace">OPERATIONAL WORKSPACE</div>
        
        <nav>
          {navItems.map(([label, Icon]) => {
            let badge = null;
            if (label === 'Outstanding' && summary?.unpaid_bills) badge = summary.unpaid_bills;
            if (label === 'Warehouse' && summary?.in_warehouse_bills) badge = summary.in_warehouse_bills;
            if (label === 'Bill Returns' && summary?.unreturned_bills) badge = summary.unreturned_bills;

            return (
              <button
                key={label}
                className={`navitem ${page === label ? 'active' : ''}`}
                onClick={() => { setPage(label); setQuery(''); }}
              >
                <Icon size={18} />
                <span>{label}</span>
                {badge ? <i>{badge}</i> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="role-switcher">
            <span className="role-label"><ShieldCheck size={14}/> Active Perspective:</span>
            <select value={activeRole} onChange={e => setActiveRole(e.target.value as any)} className="role-select">
              <option value="Admin">Admin / Management</option>
              <option value="Booking Clerk">Booking Clerk</option>
              <option value="Cashier">Cashier / Accounts</option>
              <option value="Driver">Field Driver</option>
            </select>
          </div>

          <div className="profile">
            <div className="avatar">{activeRole.slice(0, 2).toUpperCase()}</div>
            <div>
              <b>{activeRole === 'Admin' ? 'Saurav (Admin)' : activeRole === 'Cashier' ? 'Pooja Sharma' : 'Sunil Verma'}</b>
              <small>{activeRole} · Central Hub</small>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main">
        {/* Topbar */}
        <header className="topbar">
          <div className="breadcrumb">
            <span className="crumb">Hub Operations</span>
            <span className="slash">/</span>
            <b>{page}</b>
          </div>

          <div className="topright">
            <div className="system-status">
              <span className="dot online"></span>
              <span>Hub Online · Zero-Loss Engine</span>
            </div>
            
            <button className="refresh-btn" onClick={loadData} title="Refresh Live Data">
              <RefreshCw size={15} />
            </button>

            <div className="user-badge">
              <span className="user-pill">{activeRole}</span>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="content">
          {/* Notice Banner */}
          {notice && (
            <div className={`notice-box ${notice.type}`}>
              <span>{notice.text}</span>
              <button onClick={() => setNotice(null)}><X size={15} /></button>
            </div>
          )}

          {/* Module 1: Overview */}
          {page === 'Overview' && (
            <>
              <div className="welcome">
                <div>
                  <div className="eyebrow">CARGOFLOW ENTERPRISE LOGISTICS SUITE</div>
                  <h1>Operational Overview & Live Transport Flow</h1>
                  <p>Real-time booking manifest, warehouse staging, dispatch runsheets, and physical bill reconciliation.</p>
                </div>
                <div className="datechip">
                  <Calendar size={14}/>
                  {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
              </div>

              {/* Stat Cards */}
              <div className="stats">
                {statCards.map((c, i) => (
                  <div className="stat" key={i}>
                    <div className="stat-top">
                      <span>{c.title}</span>
                      <div className={`stat-icon ${c.color}`}><c.icon size={18} /></div>
                    </div>
                    <strong>{c.value}</strong>
                    <small>{c.sub}</small>
                  </div>
                ))}
              </div>

              {/* Urgent Action Row */}
              <div className="attention-bar">
                <div className="att-item">
                  <Warehouse size={16} className="text-blue" />
                  <span><b>{summary?.in_warehouse_bills ?? 0}</b> Consignments in Warehouse ready for dispatch</span>
                  <button className="link-btn" onClick={() => setPage('Warehouse')}>Stage & Dispatch →</button>
                </div>
                <div className="att-item">
                  <ClipboardCheck size={16} className="text-orange" />
                  <span><b>{summary?.unreturned_bills ?? 0}</b> Bills with drivers awaiting POD reconciliation</span>
                  <button className="link-btn" onClick={() => setPage('Bill Returns')}>Reconcile →</button>
                </div>
                <div className="att-item">
                  <IndianRupee size={16} className="text-green" />
                  <span><b>{money(summary?.pending_cash_verification ?? 0)}</b> Cash collections awaiting cashier verification</span>
                  <button className="link-btn" onClick={() => setPage('Collections')}>Verify Cash →</button>
                </div>
              </div>

              {/* Grid: Recent Bills & Quick Actions */}
              <div className="section-grid">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Recent Consignment Bills (LR)</h2>
                      <p>Latest active transport bills in system</p>
                    </div>
                    <button className="textbtn" onClick={() => setPage('Bill Register')}>
                      View all bills <ArrowUpRight size={15} />
                    </button>
                  </div>
                  <BillTable 
                    bills={bills.slice(0, 6)} 
                    onView={setSelectedBill} 
                    onPay={setPaymentModalBill} 
                    onReconcile={setPodModalBill} 
                  />
                </section>

                <section className="panel quick-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Operational Shortcuts</h2>
                      <p>Primary daily clerk & driver actions</p>
                    </div>
                  </div>
                  <div className="quick-actions-list">
                    <button onClick={() => setPage('New Booking')}>
                      <div className="q-icon purple"><PackagePlus size={18}/></div>
                      <div className="q-text">
                        <b>Create New Booking (LR)</b>
                        <small>Book goods, calculate freight & generate bill</small>
                      </div>
                      <ArrowUpRight size={16}/>
                    </button>
                    <button onClick={() => setPage('Warehouse')}>
                      <div className="q-icon blue"><Warehouse size={18}/></div>
                      <div className="q-text">
                        <b>Warehouse Staging</b>
                        <small>Inspect cargo & prepare delivery runsheets</small>
                      </div>
                      <ArrowUpRight size={16}/>
                    </button>
                    <button onClick={() => setPage('Bill Returns')}>
                      <div className="q-icon orange"><ClipboardCheck size={18}/></div>
                      <div className="q-text">
                        <b>Driver Bill Return & POD</b>
                        <small>Verify signed physical bills returned by drivers</small>
                      </div>
                      <ArrowUpRight size={16}/>
                    </button>
                    <button onClick={() => setPage('Collections')}>
                      <div className="q-icon green"><IndianRupee size={18}/></div>
                      <div className="q-text">
                        <b>Cashier Settlement Desk</b>
                        <small>Verify cash collected & print money receipts</small>
                      </div>
                      <ArrowUpRight size={16}/>
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}

          {/* Module 2: Customers */}
          {page === 'Customers' && (
            <div className="two-column-layout">
              <section className="panel form-panel">
                <div className="panel-head">
                  <div>
                    <h2>Register New Consignor / Party</h2>
                    <p>Add customer profile with GST, credit limit, and delivery premises</p>
                  </div>
                </div>
                <form className="formgrid" onSubmit={handleCreateCustomer}>
                  <label className="wide">
                    Business / Party Name *
                    <input name="name" required placeholder="e.g. Balaji Steel & Hardware Traders" />
                  </label>
                  <label>
                    Customer Type *
                    <select name="customer_type">
                      <option value="Shop">Shop / Retailer</option>
                      <option value="Company">Trading Company</option>
                      <option value="Corporate">Corporate Account</option>
                      <option value="Individual">Individual Sender</option>
                    </select>
                  </label>
                  <label>
                    GSTIN Number
                    <input name="gst_number" placeholder="e.g. 27AABCT1234F1Z8" />
                  </label>
                  <label>
                    Mobile Number *
                    <input name="mobile" required placeholder="e.g. 9820011223" />
                  </label>
                  <label>
                    Email Address
                    <input name="email" type="email" placeholder="accounts@business.in" />
                  </label>
                  <label>
                    Credit Limit (₹)
                    <input name="credit_limit" type="number" defaultValue="50000" step="5000" />
                  </label>
                  <label className="wide">
                    Default Delivery / Billing Address *
                    <input name="address_line" required placeholder="Shop 14, APMC Market Yard" />
                  </label>
                  <label>
                    Area / Locality *
                    <input name="area" required placeholder="e.g. Vashi Sector 19" />
                  </label>
                  <label>
                    City *
                    <input name="city" required placeholder="e.g. Navi Mumbai" />
                  </label>
                  <div className="form-actions">
                    <button className="primary" type="submit"><Plus size={16}/> Save Customer Record</button>
                  </div>
                </form>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Customer Directory ({customers.length})</h2>
                    <p>Verified consignors and parties</p>
                  </div>
                </div>
                <div className="customer-list">
                  {customers.map(c => (
                    <div className="customer-card" key={c.id}>
                      <div className="cust-header">
                        <div>
                          <b>{c.name}</b>
                          <span className="code-pill">{c.customer_code}</span>
                        </div>
                        <span className="type-badge">{c.customer_type}</span>
                      </div>
                      <div className="cust-meta">
                        <span>📞 {c.mobile || 'No mobile'}</span>
                        <span>✉️ {c.email || 'No email'}</span>
                        <span>🏛️ GST: {c.gst_number || 'Unregistered'}</span>
                        <span>💳 Credit: {money(c.credit_limit)}</span>
                      </div>
                      {c.addresses && c.addresses.length > 0 && (
                        <div className="cust-addr">
                          <MapPin size={13}/>
                          <span>{c.addresses[0].address_line}, {c.addresses[0].area}, {c.addresses[0].city}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Module 3: New Booking (Consignment Note / LR) */}
          {page === 'New Booking' && (
            <section className="panel form-panel max-width-large">
              <div className="panel-head">
                <div>
                  <h2>Consignment Booking & Lorry Receipt (LR) Generation</h2>
                  <p>Book cargo, record consignor & consignee, calculate weight/freight, and produce official transport LR bill</p>
                </div>
              </div>

              <form onSubmit={handleCreateBooking}>
                <div className="booking-section-title">1. CONSIGNOR (SENDER) SELECTION</div>
                <div className="formgrid">
                  <label className="wide">
                    Search Registered Consignor / Party *
                    <input
                      value={customerSearch}
                      onChange={e => {
                        setCustomerSearch(e.target.value);
                        setSelectedBookingCustomer(null);
                      }}
                      placeholder="Type customer name, mobile, email or customer code..."
                      required={!selectedBookingCustomer}
                    />
                    {customerSuggestions.length > 0 && !selectedBookingCustomer && (
                      <div className="suggestions">
                        {customerSuggestions.map(c => (
                          <button
                            type="button"
                            key={c.id}
                            onClick={() => {
                              setSelectedBookingCustomer(c);
                              setCustomerSearch(c.name);
                              setCustomerSuggestions([]);
                            }}
                          >
                            <div>
                              <b>{c.name}</b>
                              <small>{c.addresses?.[0]?.area}, {c.addresses?.[0]?.city}</small>
                            </div>
                            <span className="code-pill">{c.customer_code} · {c.mobile}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {selectedBookingCustomer && (
                      <div className="selected-customer-pill">
                        <CheckCircle2 size={16} className="text-green" />
                        <span>Selected Party: <b>{selectedBookingCustomer.name}</b> ({selectedBookingCustomer.customer_code})</span>
                      </div>
                    )}
                  </label>

                  <label>
                    Consignor / Sender Name *
                    <input
                      name="sender_name"
                      required
                      defaultValue={selectedBookingCustomer?.name || ''}
                      key={selectedBookingCustomer?.name || 'def-sender'}
                    />
                  </label>
                  <label>
                    Consignor Mobile
                    <input
                      name="sender_mobile"
                      defaultValue={selectedBookingCustomer?.mobile || ''}
                      key={selectedBookingCustomer?.mobile || 'def-mob'}
                      placeholder="e.g. 9820011223"
                    />
                  </label>
                </div>

                <div className="booking-section-title">2. CONSIGNEE (RECEIVER) & DESTINATION</div>
                <div className="formgrid">
                  <label>
                    Consignee / Receiver Name *
                    <input name="receiver_name" required placeholder="e.g. Modern Hardware & Sanitary" />
                  </label>
                  <label>
                    Consignee Mobile
                    <input name="receiver_mobile" placeholder="e.g. 9700011223" />
                  </label>
                  <label className="wide">
                    Exact Delivery Address *
                    <input name="delivery_address" required placeholder="Shop 4, Market Road, Near Old Bus Stand" />
                  </label>
                  <label>
                    Destination City *
                    <input name="destination_city" required defaultValue="Mumbai" />
                  </label>
                  <label>
                    Delivery Area / Locality *
                    <input name="delivery_area" required placeholder="e.g. Ghatkopar West" />
                  </label>
                </div>

                <div className="booking-section-title">3. CARGO DETAILS & CHARGES BREAKDOWN</div>
                <div className="formgrid">
                  <label className="wide">
                    Goods Description *
                    <input name="goods_description" required placeholder="e.g. Industrial Spares / FMCG Cartons" />
                  </label>
                  <label>
                    Package Count (Nos) *
                    <input name="quantity" type="number" min="1" defaultValue="1" required />
                  </label>
                  <label>
                    Gross Weight (KG) *
                    <input name="weight_kg" type="number" min="0.1" step="0.1" defaultValue="25" required />
                  </label>
                  <label>
                    Basic Freight (₹)
                    <input name="basic_freight" type="number" min="0" step="10" placeholder="Optional breakdown" />
                  </label>
                  <label>
                    Loading / Hamali (₹)
                    <input name="loading_charges" type="number" min="0" step="10" placeholder="Optional" />
                  </label>
                  <label>
                    Total Freight Amount (₹) *
                    <input name="freight" type="number" min="1" step="1" required placeholder="Grand Total (₹)" />
                  </label>
                  <label>
                    Payment Terms *
                    <select name="payment_terms">
                      <option value="To Pay">To Pay (Consignee pays on delivery)</option>
                      <option value="Paid">Paid (Cash/UPI paid at booking)</option>
                      <option value="Corporate Account">TBB (To Be Billed / Monthly Account)</option>
                    </select>
                  </label>
                  <label className="wide">
                    Payer Name / Responsible Party *
                    <input name="payer_name" required placeholder="Who is responsible for freight payment?" defaultValue={selectedBookingCustomer?.name || ''} />
                  </label>
                </div>

                <div className="form-actions mt-6">
                  <button className="primary" type="submit" disabled={!selectedBookingCustomer}>
                    <PackagePlus size={16}/> Create Booking & Generate LR Bill
                  </button>
                  {!selectedBookingCustomer && <small className="warn-text">Please search and select a customer party above first.</small>}
                </div>
              </form>
            </section>
          )}

          {/* Module 4: Bill Register */}
          {page === 'Bill Register' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>All Transport Bills & Lorry Receipts ({bills.length})</h2>
                  <p>Comprehensive register of consignment notes, delivery progress, and payment status</p>
                </div>
                <button className="primary" onClick={() => setPage('New Booking')}>
                  <Plus size={15}/> New Booking
                </button>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="register-toolbar">
                <div className="searchbox">
                  <Search size={16} />
                  <input
                    placeholder="Search bill number, receiver, sender, area..."
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                  />
                  {query && <button className="clear-btn" onClick={() => setQuery('')}>×</button>}
                </div>

                <div className="filter-group">
                  <span className="filter-label">Delivery:</span>
                  {['ALL', 'In Warehouse', 'Dispatched', 'Delivered'].map(st => (
                    <button
                      key={st}
                      className={`filter-pill ${deliveryFilter === st ? 'active' : ''}`}
                      onClick={() => setDeliveryFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="filter-group">
                  <span className="filter-label">Payment:</span>
                  {['ALL', 'Unpaid', 'Partially Paid', 'Fully Paid'].map(st => (
                    <button
                      key={st}
                      className={`filter-pill ${paymentFilter === st ? 'active' : ''}`}
                      onClick={() => setPaymentFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <BillTable 
                bills={filteredBills} 
                onView={setSelectedBill} 
                onPay={setPaymentModalBill} 
                onReconcile={setPodModalBill} 
              />
            </section>
          )}

          {/* Module 5: Warehouse & Staging */}
          {page === 'Warehouse' && (
            <div>
              <div className="warehouse-summary-grid">
                <div className="wh-card">
                  <span>Packages in Warehouse</span>
                  <strong>{warehouseData?.summary?.total_packages || 0} Nos</strong>
                  <small>{warehouseData?.summary?.total_bills_in_warehouse || 0} consignment bills</small>
                </div>
                <div className="wh-card">
                  <span>Gross Staged Weight</span>
                  <strong>{warehouseData?.summary?.total_weight_kg || 0} KG</strong>
                  <small>Pending vehicle dispatch</small>
                </div>
                <div className="wh-card">
                  <span>Freight Value in Staging</span>
                  <strong>{money(warehouseData?.summary?.total_freight_value || 0)}</strong>
                  <small>Across {warehouseData?.summary?.distinct_areas || 0} delivery zones</small>
                </div>
              </div>

              <div className="section-grid mt-4">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Cargo Staged in Warehouse Hub</h2>
                      <p>Select shipments to create a Delivery Run Sheet (DRS) and dispatch</p>
                    </div>
                    {runsheetSelectedBills.length > 0 && (
                      <button className="primary" onClick={() => setCreateRunsheetOpen(true)}>
                        <Truck size={15}/> Dispatch Selected ({runsheetSelectedBills.length})
                      </button>
                    )}
                  </div>

                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>
                            <input
                              type="checkbox"
                              checked={
                                (warehouseData?.inventory || []).length > 0 &&
                                runsheetSelectedBills.length === (warehouseData?.inventory || []).length
                              }
                              onChange={e => {
                                if (e.target.checked) {
                                  setRunsheetSelectedBills((warehouseData?.inventory || []).map((i: any) => i.bill_id));
                                } else {
                                  setRunsheetSelectedBills([]);
                                }
                              }}
                            />
                          </th>
                          <th>Bill Number</th>
                          <th>Consignee</th>
                          <th>Area / City</th>
                          <th>Goods</th>
                          <th>Pkgs</th>
                          <th>Weight</th>
                          <th>Terms</th>
                          <th>Freight</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(warehouseData?.inventory || []).length > 0 ? (
                          warehouseData.inventory.map((item: any) => (
                            <tr key={item.bill_id}>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={runsheetSelectedBills.includes(item.bill_id)}
                                  onChange={e => {
                                    if (e.target.checked) {
                                      setRunsheetSelectedBills([...runsheetSelectedBills, item.bill_id]);
                                    } else {
                                      setRunsheetSelectedBills(runsheetSelectedBills.filter(id => id !== item.bill_id));
                                    }
                                  }}
                                />
                              </td>
                              <td className="billno">{item.bill_number}</td>
                              <td><b>{item.receiver}</b></td>
                              <td>{item.delivery_area}, {item.destination_city}</td>
                              <td>{item.goods_description}</td>
                              <td>{item.quantity}</td>
                              <td>{item.weight_kg} KG</td>
                              <td><span className="badge-terms">{item.payment_terms}</span></td>
                              <td><b>{money(item.total_freight)}</b></td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={9} className="empty">
                              No cargo currently staged in warehouse. Create new bookings to load hub inventory.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Area Distribution</h2>
                      <p>Cargo grouped by delivery locality</p>
                    </div>
                  </div>
                  <div className="area-list">
                    {(warehouseData?.areas_summary || []).map((a: any) => (
                      <div className="area-row" key={a.area}>
                        <div>
                          <b>{a.area}</b>
                          <small>{a.bills_count} bills · {a.weight_kg} KG</small>
                        </div>
                        <span className="pkg-chip">{a.packages} pkgs</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Module 6: Dispatch & Runsheets */}
          {page === 'Dispatch' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Delivery Run Sheets (DRS) & Vehicle Dispatch</h2>
                  <p>Manifested delivery challans handed over to drivers for last-mile delivery</p>
                </div>
                <button className="primary" onClick={() => setPage('Warehouse')}>
                  <Truck size={15}/> Create Runsheet from Warehouse
                </button>
              </div>

              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Runsheet No</th>
                      <th>Date</th>
                      <th>Vehicle</th>
                      <th>Driver</th>
                      <th>Route / Locality</th>
                      <th>Consignments</th>
                      <th>Value</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runsheets.length > 0 ? (
                      runsheets.map(r => (
                        <tr key={r.id}>
                          <td className="billno">{r.runsheet_number}</td>
                          <td>{r.date}</td>
                          <td><b>{r.vehicle_number}</b></td>
                          <td>{r.driver_name} ({r.driver_mobile})</td>
                          <td>{r.route_area}</td>
                          <td>{r.total_bills} bills</td>
                          <td>{money(r.total_freight)}</td>
                          <td>
                            <span className={`pill ${r.status === 'Completed' ? 'paid' : 'partial'}`}>
                              {r.status}
                            </span>
                          </td>
                          <td>
                            <a
                              href={`${API}/dispatch/runsheets/${r.id}/pdf`}
                              target="_blank"
                              rel="noreferrer"
                              className="action-btn-pdf"
                              title="Print Delivery Challan"
                            >
                              <Download size={13}/> Challan PDF
                            </a>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="empty">No dispatch runsheets created yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Module 7: Bill Returns & POD Reconciliation */}
          {page === 'Bill Returns' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Physical Bill Returns & Proof of Delivery (POD)</h2>
                  <p>Drivers hand back physical signed bills upon return to office. Reconcile customer stamps, signatures and cash collections.</p>
                </div>
              </div>

              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bill Number</th>
                      <th>Consignee</th>
                      <th>Delivery Area</th>
                      <th>Terms</th>
                      <th>Total Freight</th>
                      <th>Balance Due</th>
                      <th>Return Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.filter(b => b.bill_return_status === 'With Driver' || b.delivery_status === 'Dispatched').length > 0 ? (
                      bills
                        .filter(b => b.bill_return_status === 'With Driver' || b.delivery_status === 'Dispatched')
                        .map(b => (
                          <tr key={b.id}>
                            <td className="billno">{b.bill_number}</td>
                            <td><b>{b.receiver}</b></td>
                            <td>{b.area}</td>
                            <td><span className="badge-terms">{b.payment_terms}</span></td>
                            <td>{money(b.total_freight)}</td>
                            <td><b>{money(b.outstanding)}</b></td>
                            <td>
                              <span className="pill unpaid">With Driver</span>
                            </td>
                            <td>
                              <button className="primary-sm" onClick={() => setPodModalBill(b)}>
                                <ClipboardCheck size={14}/> Reconcile POD & Cash
                              </button>
                            </td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="empty">
                          No pending bills currently with drivers. All active dispatches have returned PODs!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Module 8: Outstanding & Credit Register */}
          {page === 'Outstanding' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Outstanding Balances & Credit Ledger</h2>
                  <p>Track unpaid and partially paid consignments with single-click payment recording</p>
                </div>
                <div className="summary-pill orange">
                  Total Outstanding: <b>{money(summary?.outstanding || 0)}</b>
                </div>
              </div>

              <BillTable 
                bills={bills.filter(b => b.outstanding > 0)} 
                onView={setSelectedBill} 
                onPay={setPaymentModalBill} 
                onReconcile={setPodModalBill} 
              />
            </section>
          )}

          {/* Module 9: Collections & Cash Settlement Desk */}
          {page === 'Collections' && (
            <div>
              <div className="warehouse-summary-grid">
                <div className="wh-card">
                  <span>Total Payments Received</span>
                  <strong>{money(summary?.collected || 0)}</strong>
                  <small>Recorded across all channels</small>
                </div>
                <div className="wh-card">
                  <span>Pending Cash Verification</span>
                  <strong className="text-orange">{money(summary?.pending_cash_verification || 0)}</strong>
                  <small>Cash in handover awaiting cashier sign-off</small>
                </div>
                <div className="wh-card">
                  <span>Total Payment Transactions</span>
                  <strong>{payments.length} Records</strong>
                  <small>Cash, UPI & Bank settlements</small>
                </div>
              </div>

              <section className="panel mt-4">
                <div className="panel-head">
                  <div>
                    <h2>Cashier Settlement & Money Receipts</h2>
                    <p>Accounts officer desk: verify driver cash submissions and print official money receipts</p>
                  </div>
                </div>

                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>RCP #</th>
                        <th>Bill No</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Collected By</th>
                        <th>Timestamp</th>
                        <th>Cash Verification</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.length > 0 ? (
                        payments.map(p => (
                          <tr key={p.id}>
                            <td className="billno">RCP-2026-{String(p.id).padStart(5, '0')}</td>
                            <td><b>{p.bill_number}</b></td>
                            <td><strong className="text-green">{money(p.amount)}</strong></td>
                            <td><span className="method-pill">{p.payment_method}</span></td>
                            <td>{p.collected_by}</td>
                            <td>{new Date(p.collected_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</td>
                            <td>
                              {p.cash_verified ? (
                                <span className="pill paid"><Check size={12}/> Verified by {p.verified_by || 'Cashier'}</span>
                              ) : (
                                <button className="verify-cash-btn" onClick={() => handleVerifyCash(p.id)}>
                                  <ShieldCheck size={13}/> Verify Cash Deposit
                                </button>
                              )}
                            </td>
                            <td>
                              <a
                                href={`${API}/payments/${p.id}/receipt-pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className="action-btn-pdf"
                                title="Print Receipt"
                              >
                                <Download size={13}/> Receipt PDF
                              </a>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={8} className="empty">No payment transactions recorded yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Module 10: Reports & Analytics */}
          {page === 'Reports' && (
            <div className="two-column-layout">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Operational Audit Trail</h2>
                    <p>Real-time system log of all bookings, status updates, dispatches and payments</p>
                  </div>
                </div>
                <div className="audit-feed">
                  {auditLogs.map(a => (
                    <div className="audit-item" key={a.id}>
                      <div className="audit-dot"></div>
                      <div className="audit-content">
                        <div className="audit-header">
                          <b>{a.action}</b>
                          <span className="audit-time">
                            {new Date(a.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p>{a.details}</p>
                        <small>Entity: {a.entity_type} ({a.entity_id}) · User: {a.user_name}</small>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Transport KPI Breakdown</h2>
                    <p>Financial and fulfillment health metrics</p>
                  </div>
                </div>
                <div className="kpi-list">
                  <div className="kpi-item">
                    <span>Delivered & Closed Consignments</span>
                    <b>{summary?.delivered_bills || 0} / {summary?.bills || 0}</b>
                  </div>
                  <div className="kpi-item">
                    <span>Collection Efficiency</span>
                    <b>
                      {summary && summary.total_freight > 0 
                        ? `${((summary.collected / summary.total_freight) * 100).toFixed(1)}%`
                        : '0%'}
                    </b>
                  </div>
                  <div className="kpi-item">
                    <span>Active In-Transit / Dispatched</span>
                    <b>{summary?.dispatched_bills || 0} bills</b>
                  </div>
                  <div className="kpi-item">
                    <span>Staged in Hub Warehouse</span>
                    <b>{summary?.in_warehouse_bills || 0} bills</b>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Footer */}
          <footer>
            CargoFlow Enterprise <span>·</span> Production-Grade Transport Operations & Billing Engine <span>·</span> v1.0.0
          </footer>
        </div>
      </main>

      {/* --- MODAL 1: Bill Detail & Timeline --- */}
      {selectedBill && (
        <div className="modal-overlay" onClick={() => setSelectedBill(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Consignment Note: {selectedBill.bill_number}</h2>
                <p>Consignor, consignee, cargo specifications and ledger history</p>
              </div>
              <button className="modal-close" onClick={() => setSelectedBill(null)}><X size={18}/></button>
            </div>

            <div className="modal-body">
              <div className="bill-detail-grid">
                <div>
                  <small>Consignor (Sender)</small>
                  <b>{selectedBill.sender}</b>
                </div>
                <div>
                  <small>Consignee (Receiver)</small>
                  <b>{selectedBill.receiver}</b>
                </div>
                <div>
                  <small>Destination Area</small>
                  <b>{selectedBill.area}, {selectedBill.city}</b>
                </div>
                <div>
                  <small>Cargo & Weight</small>
                  <b>{selectedBill.goods_description} ({selectedBill.quantity} Nos, {selectedBill.weight_kg} KG)</b>
                </div>
                <div>
                  <small>Total Freight</small>
                  <b className="text-blue">{money(selectedBill.total_freight)}</b>
                </div>
                <div>
                  <small>Paid So Far</small>
                  <b className="text-green">{money(selectedBill.paid)}</b>
                </div>
                <div>
                  <small>Outstanding Balance</small>
                  <b className="text-orange">{money(selectedBill.outstanding)}</b>
                </div>
                <div>
                  <small>Payment Terms</small>
                  <b>{selectedBill.payment_terms} (Payer: {selectedBill.payer_name})</b>
                </div>
              </div>

              {selectedBill.pod_receiver_name && (
                <div className="pod-info-box">
                  <ShieldCheck size={18} className="text-green"/>
                  <div>
                    <b>Proof of Delivery (POD) Verified</b>
                    <p>Received by: <b>{selectedBill.pod_receiver_name}</b> · {selectedBill.pod_remarks || 'Official stamp & signature received'}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <a
                href={`${API}/bills/${selectedBill.bill_number}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="primary"
              >
                <Download size={15}/> Download LR / Consignment PDF
              </a>
              {selectedBill.outstanding > 0 && (
                <button
                  className="secondary"
                  onClick={() => {
                    setPaymentModalBill(selectedBill);
                    setSelectedBill(null);
                  }}
                >
                  <IndianRupee size={15}/> Record Payment
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 2: Record Payment --- */}
      {paymentModalBill && (
        <div className="modal-overlay" onClick={() => setPaymentModalBill(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Record Freight Payment</h2>
                <p>Bill: <b>{paymentModalBill.bill_number}</b> · Consignee: {paymentModalBill.receiver}</p>
              </div>
              <button className="modal-close" onClick={() => setPaymentModalBill(null)}><X size={18}/></button>
            </div>

            <form onSubmit={handleRecordPayment}>
              <div className="modal-body formgrid">
                <div className="wide payment-due-banner">
                  <span>Current Outstanding Balance:</span>
                  <strong>{money(paymentModalBill.outstanding)}</strong>
                </div>

                <label>
                  Payment Amount (₹) *
                  <input
                    name="amount"
                    type="number"
                    min="1"
                    max={paymentModalBill.outstanding}
                    step="1"
                    defaultValue={paymentModalBill.outstanding}
                    required
                  />
                </label>

                <label>
                  Payment Method *
                  <select name="payment_method">
                    <option value="Cash">Cash (Driver / Office Counter)</option>
                    <option value="UPI">UPI (GooglePay / PhonePe / QR)</option>
                    <option value="Bank Transfer">NEFT / RTGS / IMPS</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </label>

                <label>
                  Collector Staff Name *
                  <input name="collected_by" required defaultValue="Sunil Verma" />
                </label>

                <label>
                  Transaction / UTR Reference
                  <input name="transaction_ref" placeholder="Optional for Cash" />
                </label>

                <label className="wide">
                  Internal Remarks / Notes
                  <input name="notes" placeholder="e.g. Cleared at delivery site" />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setPaymentModalBill(null)}>Cancel</button>
                <button className="primary" type="submit"><IndianRupee size={15}/> Confirm & Record Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 3: Reconcile POD & Driver Cash --- */}
      {podModalBill && (
        <div className="modal-overlay" onClick={() => setPodModalBill(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Reconcile Returned Bill & POD</h2>
                <p>Bill: <b>{podModalBill.bill_number}</b> · Consignee: {podModalBill.receiver}</p>
              </div>
              <button className="modal-close" onClick={() => setPodModalBill(null)}><X size={18}/></button>
            </div>

            <form onSubmit={handleReconcilePOD}>
              <div className="modal-body formgrid">
                <div className="wide pod-banner">
                  <ClipboardCheck size={20}/>
                  <div>
                    <b>Physical Bill Handover Verification</b>
                    <small>Confirm customer signed the delivery copy and driver returned it to office.</small>
                  </div>
                </div>

                <label className="wide">
                  Receiver Person / Signee Name *
                  <input name="receiver_name" required defaultValue={podModalBill.receiver} placeholder="Person who signed & stamped" />
                </label>

                <label>
                  Cash Collected by Driver (₹)
                  <input
                    name="payment_amount"
                    type="number"
                    min="0"
                    max={podModalBill.outstanding}
                    defaultValue={podModalBill.payment_terms === 'To Pay' ? podModalBill.outstanding : 0}
                  />
                  <small>Leave 0 if already paid or customer did not pay</small>
                </label>

                <label>
                  POD Remarks
                  <input name="remarks" defaultValue="Received in good order & condition. Stamped." />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setPodModalBill(null)}>Cancel</button>
                <button className="primary" type="submit"><Check size={15}/> Complete POD Reconciliation</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 4: Create Runsheet --- */}
      {createRunsheetOpen && (
        <div className="modal-overlay" onClick={() => setCreateRunsheetOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Create Delivery Run Sheet (DRS)</h2>
                <p>Assign {runsheetSelectedBills.length} staged bills to a delivery vehicle & driver</p>
              </div>
              <button className="modal-close" onClick={() => setCreateRunsheetOpen(false)}><X size={18}/></button>
            </div>

            <form onSubmit={handleCreateRunsheet}>
              <div className="modal-body formgrid">
                <label>
                  Vehicle Number *
                  <select name="vehicle_number">
                    <option value="MH-04-GP-8841">MH-04-GP-8841 (Tata 407 3.5T)</option>
                    <option value="MH-04-KF-1029">MH-04-KF-1029 (Eicher 17ft)</option>
                    <option value="MH-04-BB-5620">MH-04-BB-5620 (Bolero Maxi Truck)</option>
                  </select>
                </label>

                <label>
                  Driver Name *
                  <input name="driver_name" required defaultValue="Ramesh Yadav" />
                </label>

                <label>
                  Driver Mobile *
                  <input name="driver_mobile" required defaultValue="9822114455" />
                </label>

                <label>
                  Route Area / Sector *
                  <input name="route_area" required placeholder="e.g. Majiwada - Thane West" />
                </label>

                <label className="wide">
                  Dispatch Notes
                  <input name="notes" placeholder="Special handling or gate entry pass instructions" />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setCreateRunsheetOpen(false)}>Cancel</button>
                <button className="primary" type="submit"><Truck size={15}/> Dispatch Vehicle & Generate Challan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Reusable Enterprise Bill Table
function BillTable({
  bills,
  onView,
  onPay,
  onReconcile
}: {
  bills: Bill[];
  onView: (b: Bill) => void;
  onPay: (b: Bill) => void;
  onReconcile: (b: Bill) => void;
}) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>LR Number</th>
            <th>Consignee</th>
            <th>Area / City</th>
            <th>Pkgs</th>
            <th>Freight</th>
            <th>Paid</th>
            <th>Outstanding</th>
            <th>Payment</th>
            <th>Delivery Status</th>
            <th>Physical POD</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {bills.length > 0 ? (
            bills.map(b => (
              <tr key={b.id}>
                <td className="billno" onClick={() => onView(b)} style={{ cursor: 'pointer' }}>
                  {b.bill_number}
                </td>
                <td>
                  <b>{b.receiver}</b>
                  <small className="sub-sender">From: {b.sender}</small>
                </td>
                <td>{b.area}, {b.city}</td>
                <td>{b.quantity} Nos</td>
                <td>{money(b.total_freight)}</td>
                <td className="text-green">{money(b.paid)}</td>
                <td className={b.outstanding > 0 ? 'text-orange font-bold' : ''}>
                  {money(b.outstanding)}
                </td>
                <td>
                  <span className={`pill ${b.payment_status === 'Fully Paid' ? 'paid' : b.payment_status === 'Partially Paid' ? 'partial' : 'unpaid'}`}>
                    {b.payment_status}
                  </span>
                </td>
                <td>
                  <span className={`pill-status ${b.delivery_status.toLowerCase().replace(/\s+/g, '-')}`}>
                    {b.delivery_status}
                  </span>
                </td>
                <td>
                  <span className={`pill-pod ${b.bill_return_status.includes('Returned') ? 'pod-yes' : 'pod-no'}`}>
                    {b.bill_return_status}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <a
                      href={`${API}/bills/${b.bill_number}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="action-icon-btn"
                      title="Download Consignment LR PDF"
                    >
                      <Download size={14}/>
                    </a>
                    <button className="action-icon-btn" onClick={() => onView(b)} title="View Details">
                      <Eye size={14}/>
                    </button>
                    {b.outstanding > 0 && (
                      <button className="action-icon-btn pay-btn" onClick={() => onPay(b)} title="Record Payment">
                        <IndianRupee size={14}/>
                      </button>
                    )}
                    {b.bill_return_status === 'With Driver' && (
                      <button className="action-icon-btn pod-btn" onClick={() => onReconcile(b)} title="Reconcile Returned Bill & POD">
                        <ClipboardCheck size={14}/>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={11} className="empty">
                No matching transport bills found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
