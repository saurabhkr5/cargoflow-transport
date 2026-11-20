import React, { useEffect, useState, useMemo } from 'react';
import {
  LayoutDashboard, Users, PackagePlus, ReceiptText, Warehouse, Truck,
  ClipboardCheck, Wallet, IndianRupee, BarChart3, Settings, Search,
  Bell, ArrowUpRight, Boxes, CircleAlert, CheckCircle2, Download,
  Plus, Eye, ShieldCheck, RefreshCw, X, AlertTriangle, FileText,
  UserCheck, MapPin, Calendar, Clock, Check, Trash2, TrendingUp,
  PieChart as PieIcon, Lightbulb, ChevronRight, ZoomIn, ZoomOut,
  SlidersHorizontal, ChevronLeft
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

interface GoodMaster {
  id: number;
  item_name: string;
  package_type: string;
  default_rate: number;
  description?: string;
}

interface GoodsItemRow {
  goods_name: string;
  package_type: string;
  quantity: number;
  weight_kg?: number;
  item_rate: number;
  total_amount: number;
  save_to_master?: boolean;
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
  weight_kg?: number;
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

interface ReportInsights {
  daily_revenue: Array<{ day: string; billed: number; collected: number }>;
  payment_methods: Array<{ method: string; amount: number; percentage: number }>;
  top_areas: Array<{ area: string; count: number }>;
  key_insights: string[];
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
  const [goodsCatalog, setGoodsCatalog] = useState<GoodMaster[]>([]);
  const [runsheets, setRunsheets] = useState<Runsheet[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [insights, setInsights] = useState<ReportInsights | null>(null);
  const [warehouseData, setWarehouseData] = useState<any>(null);
  
  // UI & View Adjustments
  const [query, setQuery] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [activeRole, setActiveRole] = useState<'Admin' | 'Booking Clerk' | 'Cashier' | 'Driver'>('Admin');
  
  // User Screen Adjustable Controls
  const [zoomScale, setZoomScale] = useState<number>(() => {
    const saved = localStorage.getItem('cf_zoom');
    return saved ? Number(saved) : 90; // Default to 90% for clean screen fit
  });
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    const saved = localStorage.getItem('cf_compact');
    return saved !== null ? saved === 'true' : true;
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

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

  // New Booking Dynamic Items & Auto-Calculations
  const [bookingItems, setBookingItems] = useState<GoodsItemRow[]>([
    { goods_name: 'Grocery & FMCG', package_type: 'Carton', quantity: 10, item_rate: 100, total_amount: 1000, save_to_master: false }
  ]);
  const [loadingCharge, setLoadingCharge] = useState<number>(100);
  const [deliveryFee, setDeliveryFee] = useState<number>(50);
  const [optionalWeight, setOptionalWeight] = useState<string>('');

  // Initial Data Fetch
  const loadData = () => {
    fetch(`${API}/reports/summary`).then(r => r.json()).then(d => setSummary(d && !d.detail ? d : null)).catch(() => {});
    fetch(`${API}/reports/insights`).then(r => r.json()).then(d => setInsights(d && !d.detail ? d : null)).catch(() => {});
    fetch(`${API}/bills`).then(r => r.json()).then(d => setBills(Array.isArray(d) ? d : [])).catch(() => setBills([]));
    fetch(`${API}/customers`).then(r => r.json()).then(d => setCustomers(Array.isArray(d) ? d : [])).catch(() => setCustomers([]));
    fetch(`${API}/goods`).then(r => r.json()).then(d => setGoodsCatalog(Array.isArray(d) ? d : [])).catch(() => setGoodsCatalog([]));
    fetch(`${API}/warehouse/inventory`).then(r => r.json()).then(d => setWarehouseData(d && !d.detail ? d : null)).catch(() => {});
    fetch(`${API}/dispatch/runsheets`).then(r => r.json()).then(d => setRunsheets(Array.isArray(d) ? d : [])).catch(() => setRunsheets([]));
    fetch(`${API}/payments/collections-summary`).then(r => r.json()).then(d => setPayments(Array.isArray(d?.payments) ? d.payments : [])).catch(() => setPayments([]));
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Persist Zoom and Compact choices
  const changeZoom = (newZoom: number) => {
    const clamped = Math.max(75, Math.min(125, newZoom));
    setZoomScale(clamped);
    localStorage.setItem('cf_zoom', String(clamped));
  };

  const toggleCompact = () => {
    const next = !isCompact;
    setIsCompact(next);
    localStorage.setItem('cf_compact', String(next));
  };

  // Customer search debouncing
  useEffect(() => {
    if (customerSearch.trim().length < 2) {
      setCustomerSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`${API}/customers?q=${encodeURIComponent(customerSearch)}`)
        .then(r => r.json())
        .then(d => setCustomerSuggestions(Array.isArray(d) ? d : []))
        .catch(() => setCustomerSuggestions([]));
    }, 200);
    return () => clearTimeout(t);
  }, [customerSearch]);

  const showNotice = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 6000);
  };

  // Auto-calculated Financials
  const itemsSubtotal = useMemo(() => {
    return bookingItems.reduce((acc, it) => acc + (Number(it.total_amount) || 0), 0);
  }, [bookingItems]);

  const totalPackagesCount = useMemo(() => {
    return bookingItems.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
  }, [bookingItems]);

  const grandTotalAmount = useMemo(() => {
    return itemsSubtotal + (Number(loadingCharge) || 0) + (Number(deliveryFee) || 0);
  }, [itemsSubtotal, loadingCharge, deliveryFee]);

  // Handle Goods Item Row Changes
  const updateItemRow = (index: number, field: keyof GoodsItemRow, value: any) => {
    const updated = [...bookingItems];
    updated[index] = { ...updated[index], [field]: value };
    
    if (field === 'quantity' || field === 'item_rate') {
      const q = field === 'quantity' ? Number(value) : updated[index].quantity;
      const r = field === 'item_rate' ? Number(value) : updated[index].item_rate;
      if (r > 0) {
        updated[index].total_amount = q * r;
      }
    }
    setBookingItems(updated);
  };

  const addItemRow = () => {
    setBookingItems([
      ...bookingItems,
      { goods_name: '', package_type: 'Carton', quantity: 1, item_rate: 0, total_amount: 0, save_to_master: false }
    ]);
  };

  const removeItemRow = (index: number) => {
    if (bookingItems.length === 1) {
      showNotice('At least one goods item is required in the bill', 'info');
      return;
    }
    setBookingItems(bookingItems.filter((_, i) => i !== index));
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
          label: 'Main Office/Shop',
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
      if (!r.ok) throw new Error(d.detail || 'Failed to save customer');
      showNotice(`Customer "${d.name}" saved! Code: ${d.customer_code}`);
      (e.target as HTMLFormElement).reset();
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Booking Form Submit with Multiple Goods & Auto-Calculations
  const handleCreateBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedBookingCustomer) {
      showNotice('Please search and select the sender (Bhejne Wala) first', 'error');
      return;
    }
    if (bookingItems.length === 0 || !bookingItems[0].goods_name.trim()) {
      showNotice('Please enter at least one type of good', 'error');
      return;
    }

    const fd = new FormData(e.currentTarget);
    const terms = String(fd.get('payment_terms'));
    const payer = String(fd.get('payer_name'));

    const payload = {
      booking_party_id: selectedBookingCustomer.id,
      sender_name: String(fd.get('sender_name')),
      sender_mobile: String(fd.get('sender_mobile') || '') || null,
      receiver_name: String(fd.get('receiver_name')),
      receiver_mobile: String(fd.get('receiver_mobile') || '') || null,
      delivery_address: String(fd.get('delivery_address')),
      destination_city: String(fd.get('destination_city')),
      delivery_area: String(fd.get('delivery_area')),
      quantity: totalPackagesCount,
      weight_kg: optionalWeight.trim() ? Number(optionalWeight) : null,
      items: bookingItems.map(it => ({
        goods_name: it.goods_name.trim(),
        package_type: it.package_type,
        quantity: Number(it.quantity) || 1,
        weight_kg: it.weight_kg ? Number(it.weight_kg) : null,
        item_rate: Number(it.item_rate) || 0,
        total_amount: Number(it.total_amount) || 0
      })),
      basic_freight: itemsSubtotal,
      loading_charges: Number(loadingCharge) || 0,
      delivery_charges: Number(deliveryFee) || 0,
      freight: grandTotalAmount,
      payment_terms: terms,
      payer_name: payer
    };

    try {
      const r = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Could not create booking');
      showNotice(`Booking Done! Bill: ${d.bill_number} · Total: ${money(d.total_amount)}`);
      (e.target as HTMLFormElement).reset();
      setSelectedBookingCustomer(null);
      setCustomerSearch('');
      setBookingItems([{ goods_name: 'Grocery & FMCG', package_type: 'Carton', quantity: 10, item_rate: 100, total_amount: 1000 }]);
      setOptionalWeight('');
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
      collected_by: String(fd.get('collected_by')),
      notes: String(fd.get('notes') || '') || null
    };

    try {
      const r = await fetch(`${API}/payments/bills/${paymentModalBill.bill_number}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Payment could not be saved');
      showNotice(`Payment of ${money(amount)} collected for ${paymentModalBill.bill_number}!`);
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
      if (!r.ok) throw new Error(d.detail || 'Verification failed');
      showNotice(`Bill ${podModalBill.bill_number} marked Delivered with Signed Proof!`);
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
        body: JSON.stringify({ verified_by: `Cashier (${activeRole})`, notes: 'Cash counted in drawer' })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Verification failed');
      showNotice(`Cash payment #${paymentId} verified and added to drawer.`);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Create Runsheet
  const handleCreateRunsheet = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (runsheetSelectedBills.length === 0) {
      showNotice('Please select at least one bill to send for delivery', 'error');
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
      showNotice(`Trip ${d.runsheet_number} created with ${d.total_bills} bills dispatched!`);
      setCreateRunsheetOpen(false);
      setRunsheetSelectedBills([]);
      loadData();
      setPage('Dispatch');
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Friendly Stat Cards
  const statCards = [
    { title: 'Total Bookings', value: summary?.bookings ?? '—', sub: 'Total parcels booked', icon: PackagePlus, color: 'blue' },
    { title: 'Total Billed Amount', value: summary ? money(summary.total_freight) : '—', sub: 'Total transport charges', icon: IndianRupee, color: 'purple' },
    { title: 'Money Collected', value: summary ? money(summary.collected) : '—', sub: 'Received in cash/online', icon: CheckCircle2, color: 'green' },
    { title: 'Pending to Collect', value: summary ? money(summary.outstanding) : '—', sub: `${summary?.unpaid_bills ?? 0} bills pending (Baaqi)`, icon: CircleAlert, color: 'orange' },
  ];

  return (
    <div className={`shell ${isCompact ? 'compact-mode' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark">CF</div>
          <div className="brand-text">
            <b>CargoFlow</b>
            <small>TRANSPORT MANAGER</small>
          </div>
          <button
            className="sidebar-toggle-btn"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar to Fit More'}
          >
            <ChevronLeft size={16} />
          </button>
        </div>
        
        <div className="workspace">OPERATIONS</div>
        
        <nav>
          {navItems.map(([label, Icon]) => {
            let badge = null;
            if (label === 'Outstanding' && summary?.unpaid_bills) badge = summary.unpaid_bills;
            if (label === 'Warehouse' && summary?.in_warehouse_bills) badge = summary.in_warehouse_bills;
            if (label === 'Bill Returns' && summary?.unreturned_bills) badge = summary.unreturned_bills;

            const displayLabel = 
              label === 'Outstanding' ? 'Pending Balance' :
              label === 'Bill Returns' ? 'Delivery Proofs' :
              label === 'Collections' ? 'Cashier Desk' : label;

            return (
              <button
                key={label}
                className={`navitem ${page === label ? 'active' : ''}`}
                onClick={() => { setPage(label); setQuery(''); }}
                title={displayLabel}
              >
                <Icon size={18} />
                <span className="navitem-text">{displayLabel}</span>
                {badge ? <i>{badge}</i> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="role-switcher">
            <span className="role-label"><ShieldCheck size={14}/> Logged in as:</span>
            <select value={activeRole} onChange={e => setActiveRole(e.target.value as any)} className="role-select">
              <option value="Admin">Manager / Admin</option>
              <option value="Booking Clerk">Booking Clerk</option>
              <option value="Cashier">Cashier (Accounts)</option>
              <option value="Driver">Driver / Field Staff</option>
            </select>
          </div>

          <div className="profile">
            <div className="avatar">{activeRole.slice(0, 2).toUpperCase()}</div>
            <div className="profile-text">
              <b>{activeRole}</b>
              <small>Local Branch</small>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main">
        {/* Topbar with Screen Zoom & Adjustable View Controls */}
        <header className="topbar">
          <div className="breadcrumb">
            <span className="crumb">Office Workspace</span>
            <span className="slash">/</span>
            <b>{page}</b>
          </div>

          <div className="topright">
            {/* Screen Scale / Zoom Controls */}
            <div className="screen-adjust-bar" title="Adjust screen size to eliminate scrolling">
              <span className="adjust-label"><SlidersHorizontal size={13}/> Scale:</span>
              <button className="zoom-btn" onClick={() => changeZoom(zoomScale - 5)} title="Zoom Out (Fit More)">
                <ZoomOut size={13}/>
              </button>
              <span className="zoom-value">{zoomScale}%</span>
              <button className="zoom-btn" onClick={() => changeZoom(zoomScale + 5)} title="Zoom In">
                <ZoomIn size={13}/>
              </button>
              <button
                className={`density-pill-btn ${isCompact ? 'active' : ''}`}
                onClick={toggleCompact}
                title="Toggle High Density / Fit Screen Mode"
              >
                {isCompact ? '✓ Compact Fit' : 'Normal'}
              </button>
            </div>

            <div className="system-status">
              <span className="dot online"></span>
              <span>Online</span>
            </div>
            
            <button className="refresh-btn" onClick={loadData} title="Refresh data">
              <RefreshCw size={14} />
            </button>

            <div className="user-badge">
              <span className="user-pill">{activeRole}</span>
            </div>
          </div>
        </header>

        {/* Content Area with Dynamic Zoom Styling */}
        <div className="content" style={{ zoom: `${zoomScale}%` }}>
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
              <div className="welcome compact-welcome">
                <div>
                  <h1>Daily Transport Summary</h1>
                  <p>Track goods booked, godown staging, delivery trips, and pending cash collections.</p>
                </div>
                <div className="datechip">
                  <Calendar size={13}/>
                  {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
              </div>

              {/* Stat Cards in tight row */}
              <div className="stats compact-stats">
                {statCards.map((c, i) => (
                  <div className="stat" key={i}>
                    <div className="stat-top">
                      <span>{c.title}</span>
                      <div className={`stat-icon ${c.color}`}><c.icon size={16} /></div>
                    </div>
                    <strong>{c.value}</strong>
                    <small>{c.sub}</small>
                  </div>
                ))}
              </div>

              {/* Urgent Action Row */}
              <div className="attention-bar compact-att">
                <div className="att-item">
                  <Warehouse size={15} className="text-blue" />
                  <span><b>{summary?.in_warehouse_bills ?? 0}</b> parcels in godown</span>
                  <button className="link-btn" onClick={() => setPage('Warehouse')}>Load & Send →</button>
                </div>
                <div className="att-item">
                  <ClipboardCheck size={15} className="text-orange" />
                  <span><b>{summary?.unreturned_bills ?? 0}</b> bills waiting for signed proof</span>
                  <button className="link-btn" onClick={() => setPage('Bill Returns')}>Verify Proof →</button>
                </div>
                <div className="att-item">
                  <IndianRupee size={15} className="text-green" />
                  <span><b>{money(summary?.pending_cash_verification ?? 0)}</b> driver cash waiting</span>
                  <button className="link-btn" onClick={() => setPage('Collections')}>Check Cash →</button>
                </div>
              </div>

              {/* Grid: Recent Bills & Quick Actions */}
              <div className="section-grid">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Recent Bills Generated</h2>
                      <p>Latest transport bills issued today</p>
                    </div>
                    <button className="textbtn" onClick={() => setPage('Bill Register')}>
                      See all bills <ArrowUpRight size={14} />
                    </button>
                  </div>
                  <BillTable 
                    bills={bills.slice(0, 5)} 
                    onView={setSelectedBill} 
                    onPay={setPaymentModalBill} 
                    onReconcile={setPodModalBill} 
                    compactHeight={true}
                  />
                </section>

                <section className="panel quick-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Quick Operations</h2>
                      <p>Daily clerk actions</p>
                    </div>
                  </div>
                  <div className="quick-actions-list">
                    <button onClick={() => setPage('New Booking')}>
                      <div className="q-icon purple"><PackagePlus size={16}/></div>
                      <div className="q-text">
                        <b>Create New Bill (Booking)</b>
                        <small>Multiple goods, auto-calculating total</small>
                      </div>
                      <ArrowUpRight size={14}/>
                    </button>
                    <button onClick={() => setPage('Warehouse')}>
                      <div className="q-icon blue"><Warehouse size={16}/></div>
                      <div className="q-text">
                        <b>Godown / Loading Staging</b>
                        <small>See staged parcels & make vehicle list</small>
                      </div>
                      <ArrowUpRight size={14}/>
                    </button>
                    <button onClick={() => setPage('Bill Returns')}>
                      <div className="q-icon orange"><ClipboardCheck size={16}/></div>
                      <div className="q-text">
                        <b>Signed Bill Proof (POD)</b>
                        <small>Verify returned bills brought by drivers</small>
                      </div>
                      <ArrowUpRight size={14}/>
                    </button>
                    <button onClick={() => setPage('Collections')}>
                      <div className="q-icon green"><IndianRupee size={16}/></div>
                      <div className="q-text">
                        <b>Cashier Deposit Desk</b>
                        <small>Take cash from drivers & print receipt</small>
                      </div>
                      <ArrowUpRight size={14}/>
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
                    <h2>Save Customer / Party Details</h2>
                    <p>Save customer name once and reuse it in future bookings easily.</p>
                  </div>
                </div>
                <form className="formgrid" onSubmit={handleCreateCustomer}>
                  <label className="wide">
                    Party / Shop / Business Name *
                    <input name="name" required placeholder="e.g. Sharma Kirana Store / Balaji Hardware" />
                  </label>
                  <label>
                    Customer Type
                    <select name="customer_type">
                      <option value="Shop">Shop / Retail Store</option>
                      <option value="Company">Trading Company</option>
                      <option value="Corporate">Corporate / Factory</option>
                      <option value="Individual">Individual Person</option>
                    </select>
                  </label>
                  <label>
                    Mobile Phone Number *
                    <input name="mobile" required placeholder="e.g. 9820011223" />
                  </label>
                  <label>
                    GST Number (Optional)
                    <input name="gst_number" placeholder="Optional" />
                  </label>
                  <label>
                    Email (Optional)
                    <input name="email" type="email" placeholder="Optional" />
                  </label>
                  <label className="wide">
                    Full Address (Shop/Godown Address) *
                    <input name="address_line" required placeholder="Shop 12, Station Road, Near Market" />
                  </label>
                  <label>
                    Area / Locality *
                    <input name="area" required placeholder="e.g. Vashi / Ghatkopar" />
                  </label>
                  <label>
                    City *
                    <input name="city" required defaultValue="Mumbai" />
                  </label>
                  <div className="form-actions">
                    <button className="primary" type="submit"><Plus size={15}/> Save Customer</button>
                  </div>
                </form>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Saved Parties & Customers ({customers.length})</h2>
                    <p>Click on any booking to use these parties</p>
                  </div>
                </div>
                <div className="customer-list scrollable-list">
                  {(Array.isArray(customers) ? customers : []).map(c => (
                    <div className="customer-card" key={c.id}>
                      <div className="cust-header">
                        <div>
                          <b>{c.name}</b>
                          <span className="code-pill">{c.customer_code}</span>
                        </div>
                        <span className="type-badge">{c.customer_type}</span>
                      </div>
                      <div className="cust-meta">
                        <span>📞 {c.mobile || 'No phone'}</span>
                        <span>GST: {c.gst_number || 'Unregistered'}</span>
                      </div>
                      {c.addresses && c.addresses.length > 0 && (
                        <div className="cust-addr">
                          <MapPin size={12}/>
                          <span>{c.addresses[0].address_line}, {c.addresses[0].area}, {c.addresses[0].city}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Module 3: New Booking - ZERO SCROLL SIDE-BY-SIDE LAYOUT */}
          {page === 'New Booking' && (
            <div className="panel no-scroll-booking-panel">
              <div className="panel-head compact-head">
                <div>
                  <h2>Create New Booking & Transport Bill (LR)</h2>
                  <p>All-in-one screen: enter parties on the left, add goods and see auto-calculated total on the right.</p>
                </div>
              </div>

              <form onSubmit={handleCreateBooking} className="booking-split-container">
                {/* LEFT COLUMN: Sender & Receiver */}
                <div className="booking-left-col">
                  {/* Sender Section */}
                  <div className="booking-box">
                    <div className="box-title">1. SENDER DETAILS (Bhejne Wala)</div>
                    <div className="formgrid tight-grid">
                      <label className="wide">
                        Search Saved Customer *
                        <input
                          value={customerSearch}
                          onChange={e => {
                            setCustomerSearch(e.target.value);
                            setSelectedBookingCustomer(null);
                          }}
                          placeholder="Type party name or mobile..."
                          required={!selectedBookingCustomer}
                        />
                        {Array.isArray(customerSuggestions) && customerSuggestions.length > 0 && !selectedBookingCustomer && (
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
                                <span className="code-pill">{c.customer_code}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {selectedBookingCustomer && (
                          <div className="selected-customer-pill tight">
                            <CheckCircle2 size={14} className="text-green" />
                            <span>Selected: <b>{selectedBookingCustomer.name}</b></span>
                          </div>
                        )}
                      </label>

                      <label>
                        Sender Name *
                        <input
                          name="sender_name"
                          required
                          defaultValue={selectedBookingCustomer?.name || ''}
                          key={selectedBookingCustomer?.name || 'def-sender'}
                        />
                      </label>
                      <label>
                        Sender Mobile
                        <input
                          name="sender_mobile"
                          defaultValue={selectedBookingCustomer?.mobile || ''}
                          key={selectedBookingCustomer?.mobile || 'def-mob'}
                          placeholder="Optional"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Receiver Section */}
                  <div className="booking-box mt-3">
                    <div className="box-title">2. RECEIVER DETAILS (Paane Wala)</div>
                    <div className="formgrid tight-grid">
                      <label>
                        Receiver / Shop Name *
                        <input name="receiver_name" required placeholder="e.g. Pooja Supermarket" />
                      </label>
                      <label>
                        Receiver Mobile
                        <input name="receiver_mobile" placeholder="Mobile for delivery alert" />
                      </label>
                      <label className="wide">
                        Delivery Address *
                        <input name="delivery_address" required placeholder="Shop / Building, street" />
                      </label>
                      <label>
                        Delivery Area / Locality *
                        <input name="delivery_area" required placeholder="e.g. Vashi / Ghatkopar" />
                      </label>
                      <label>
                        City *
                        <input name="destination_city" required defaultValue="Mumbai" />
                      </label>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Multiple Goods + Auto Calculated Charges + Submit */}
                <div className="booking-right-col">
                  <div className="booking-box">
                    <div className="box-title">3. GOODS & PARCELS (Add Multiple Items)</div>
                    
                    {/* Compact Goods Table */}
                    <div className="multi-goods-box tight-goods-box">
                      <div className="goods-table-header">
                        <span style={{ width: '42%' }}>Item / Good Name</span>
                        <span style={{ width: '22%' }}>Packing</span>
                        <span style={{ width: '14%' }}>Qty</span>
                        <span style={{ width: '16%' }}>Amount</span>
                        <span style={{ width: '6%' }}></span>
                      </div>

                      <div className="goods-items-scrollable">
                        {bookingItems.map((item, idx) => (
                          <div className="goods-row-item tight" key={idx}>
                            <div style={{ width: '42%' }}>
                              <input
                                list={`goods-list-${idx}`}
                                value={item.goods_name}
                                onChange={e => {
                                  const val = e.target.value;
                                  const catalog = Array.isArray(goodsCatalog) ? goodsCatalog : [];
                                  const matched = catalog.find(g => g.item_name && g.item_name.toLowerCase() === val.toLowerCase());
                                  if (matched) {
                                    updateItemRow(idx, 'goods_name', matched.item_name);
                                    updateItemRow(idx, 'package_type', matched.package_type);
                                    if (matched.default_rate > 0) {
                                      updateItemRow(idx, 'item_rate', matched.default_rate);
                                      updateItemRow(idx, 'total_amount', matched.default_rate * item.quantity);
                                    }
                                  } else {
                                    updateItemRow(idx, 'goods_name', val);
                                  }
                                }}
                                placeholder="Type good or select..."
                                required
                                className="table-input"
                              />
                              <datalist id={`goods-list-${idx}`}>
                                {(Array.isArray(goodsCatalog) ? goodsCatalog : []).map(g => (
                                  <option key={g.id} value={g.item_name}>{g.package_type} · ₹{g.default_rate}</option>
                                ))}
                              </datalist>
                            </div>

                            <div style={{ width: '22%' }}>
                              <select
                                value={item.package_type}
                                onChange={e => updateItemRow(idx, 'package_type', e.target.value)}
                                className="table-input"
                              >
                                <option value="Carton">Carton</option>
                                <option value="Bag">Bag (Bora)</option>
                                <option value="Box">Box (Peti)</option>
                                <option value="Bundle">Bundle</option>
                                <option value="Drum">Drum</option>
                                <option value="Piece">Piece</option>
                              </select>
                            </div>

                            <div style={{ width: '14%' }}>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={e => updateItemRow(idx, 'quantity', Number(e.target.value))}
                                className="table-input"
                                required
                              />
                            </div>

                            <div style={{ width: '16%' }}>
                              <input
                                type="number"
                                min="0"
                                value={item.total_amount}
                                onChange={e => updateItemRow(idx, 'total_amount', Number(e.target.value))}
                                className="table-input"
                                required
                              />
                            </div>

                            <div style={{ width: '6%', display: 'flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                className="delete-item-btn-sm"
                                onClick={() => removeItemRow(idx)}
                                title="Remove"
                              >
                                <Trash2 size={13}/>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="add-goods-row-bar tight">
                        <button type="button" className="add-item-btn-sm" onClick={addItemRow}>
                          <Plus size={13}/> + Add Item
                        </button>
                        <span className="items-summary-text-sm">
                          <b>{totalPackagesCount}</b> Pkgs | <b>{money(itemsSubtotal)}</b>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Auto-Calculated Charges & Payment Box */}
                  <div className="booking-box mt-3">
                    <div className="box-title">4. OPTIONAL WEIGHT & CHARGES</div>
                    
                    <div className="formgrid tight-grid">
                      <label>
                        Weight in KG (Optional)
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={optionalWeight}
                          onChange={e => setOptionalWeight(e.target.value)}
                          placeholder="Optional (can leave blank)"
                        />
                      </label>

                      <label>
                        Labour / Hamali (₹)
                        <input
                          type="number"
                          min="0"
                          value={loadingCharge}
                          onChange={e => setLoadingCharge(Number(e.target.value))}
                        />
                      </label>

                      <label>
                        Door Delivery Fee (₹)
                        <input
                          type="number"
                          min="0"
                          value={deliveryFee}
                          onChange={e => setDeliveryFee(Number(e.target.value))}
                        />
                      </label>

                      <label>
                        Payment Type *
                        <select name="payment_terms">
                          <option value="To Pay">To Pay (Receiver pays on delivery)</option>
                          <option value="Paid">Paid (Sender paid at booking)</option>
                          <option value="Corporate Account">Monthly Udhaar (TBB)</option>
                        </select>
                      </label>

                      <label className="wide">
                        Who will pay? (Kaun dega) *
                        <input name="payer_name" required defaultValue="Receiver" />
                      </label>
                    </div>

                    {/* Prominent Auto-Calculated Banner */}
                    <div className="auto-calc-total-banner">
                      <div>
                        <span>GRAND TOTAL BILL AMOUNT:</span>
                        <strong>{money(grandTotalAmount)}</strong>
                      </div>
                      <small>{money(itemsSubtotal)} goods + {money(loadingCharge)} labour + {money(deliveryFee)} delivery</small>
                    </div>

                    <button className="primary submit-booking-btn" type="submit" disabled={!selectedBookingCustomer}>
                      <PackagePlus size={16}/> Create Booking & Generate Bill ({money(grandTotalAmount)})
                    </button>
                    {!selectedBookingCustomer && (
                      <small className="warn-text text-center">Please search & select sender party in step 1</small>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Module 4: Bill Register */}
          {page === 'Bill Register' && (
            <section className="panel table-card-panel">
              <div className="panel-head compact-head">
                <div>
                  <h2>All Transport Bills ({bills.length})</h2>
                  <p>Search by bill number, receiver, or area. Print bills in 1 click.</p>
                </div>
                <button className="primary-sm" onClick={() => setPage('New Booking')}>
                  <Plus size={14}/> New Booking
                </button>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="register-toolbar compact-toolbar">
                <div className="searchbox compact-search">
                  <Search size={14} />
                  <input
                    placeholder="Search bill number, receiver, area..."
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
                      className={`filter-pill-sm ${deliveryFilter === st ? 'active' : ''}`}
                      onClick={() => setDeliveryFilter(st)}
                    >
                      {st === 'In Warehouse' ? 'In Godown' : st}
                    </button>
                  ))}
                </div>

                <div className="filter-group">
                  <span className="filter-label">Payment:</span>
                  {['ALL', 'Unpaid', 'Partially Paid', 'Fully Paid'].map(st => (
                    <button
                      key={st}
                      className={`filter-pill-sm ${paymentFilter === st ? 'active' : ''}`}
                      onClick={() => setPaymentFilter(st)}
                    >
                      {st === 'Unpaid' ? 'Pending' : st === 'Partially Paid' ? 'Half' : st === 'Fully Paid' ? 'Paid' : 'All'}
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

          {/* Module 5: Warehouse / Godown */}
          {page === 'Warehouse' && (
            <div className="warehouse-workspace">
              <div className="warehouse-summary-grid compact-grid">
                <div className="wh-card">
                  <span>Parcels in Godown</span>
                  <strong>{warehouseData?.summary?.total_packages || 0} Pieces</strong>
                  <small>{warehouseData?.summary?.total_bills_in_warehouse || 0} bills waiting</small>
                </div>
                <div className="wh-card">
                  <span>Delivery Areas Ready</span>
                  <strong>{warehouseData?.summary?.distinct_areas || 0} Localities</strong>
                  <small>Grouped for delivery drivers</small>
                </div>
                <div className="wh-card">
                  <span>Total Amount in Godown</span>
                  <strong>{money(warehouseData?.summary?.total_freight_value || 0)}</strong>
                  <small>To be collected upon delivery</small>
                </div>
              </div>

              <div className="section-grid mt-3">
                <section className="panel table-card-panel">
                  <div className="panel-head compact-head">
                    <div>
                      <h2>Parcels in Godown Ready to Dispatch</h2>
                      <p>Select parcels to load in a vehicle and print the driver trip challan</p>
                    </div>
                    {runsheetSelectedBills.length > 0 && (
                      <button className="primary-sm" onClick={() => setCreateRunsheetOpen(true)}>
                        <Truck size={14}/> Dispatch Selected ({runsheetSelectedBills.length})
                      </button>
                    )}
                  </div>

                  <div className="tablewrap scrollable-table-wrap">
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
                          <th>Bill No</th>
                          <th>Receiver</th>
                          <th>Area</th>
                          <th>Goods</th>
                          <th>Pieces</th>
                          <th>Payment Type</th>
                          <th>Bill Amount</th>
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
                              <td>{item.delivery_area}</td>
                              <td>{item.goods_description}</td>
                              <td>{item.quantity}</td>
                              <td><span className="badge-terms">{item.payment_terms}</span></td>
                              <td><b>{money(item.total_freight)}</b></td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={8} className="empty">
                              Godown is clear! No shipments currently waiting to dispatch.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head compact-head">
                    <div>
                      <h2>Area Wise Summary</h2>
                      <p>Parcels grouped by locality</p>
                    </div>
                  </div>
                  <div className="area-list scrollable-list">
                    {(warehouseData?.areas_summary || []).map((a: any) => (
                      <div className="area-row" key={a.area}>
                        <div>
                          <b>{a.area}</b>
                          <small>{a.bills_count} bills</small>
                        </div>
                        <span className="pkg-chip">{a.packages} pieces</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Module 6: Dispatch Trips */}
          {page === 'Dispatch' && (
            <section className="panel table-card-panel">
              <div className="panel-head compact-head">
                <div>
                  <h2>Vehicle Delivery Trips & Challans</h2>
                  <p>Print Challan PDF to give to drivers for delivery.</p>
                </div>
                <button className="primary-sm" onClick={() => setPage('Warehouse')}>
                  <Truck size={14}/> Create Trip from Godown
                </button>
              </div>

              <div className="tablewrap scrollable-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Trip Challan No</th>
                      <th>Date</th>
                      <th>Vehicle Number</th>
                      <th>Driver Name</th>
                      <th>Delivery Route / Area</th>
                      <th>Parcels</th>
                      <th>Total Value</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Array.isArray(runsheets) && runsheets.length > 0) ? (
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
                              {r.status === 'Dispatched' ? 'On Road' : r.status}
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
                              <Download size={13}/> Print Challan
                            </a>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="empty">No delivery trips created yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Module 7: Bill Returns & POD Proof */}
          {page === 'Bill Returns' && (
            <section className="panel table-card-panel">
              <div className="panel-head compact-head">
                <div>
                  <h2>Driver Return & Signed Proof (POD)</h2>
                  <p>Verify customer signed the bill and take any cash collected by driver.</p>
                </div>
              </div>

              <div className="tablewrap scrollable-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bill Number</th>
                      <th>Receiver (Shop)</th>
                      <th>Area</th>
                      <th>Payment Type</th>
                      <th>Total Amount</th>
                      <th>Cash to Collect</th>
                      <th>Status</th>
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
                            <td><b className="text-orange">{money(b.outstanding)}</b></td>
                            <td>
                              <span className="pill unpaid">Out with Driver</span>
                            </td>
                            <td>
                              <button className="primary-sm" onClick={() => setPodModalBill(b)}>
                                <ClipboardCheck size={14}/> Verify Signed Bill & Take Cash
                              </button>
                            </td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="empty">
                          All drivers have returned their bills! No pending deliveries out right now.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Module 8: Outstanding */}
          {page === 'Outstanding' && (
            <section className="panel table-card-panel">
              <div className="panel-head compact-head">
                <div>
                  <h2>Pending Payments (Baaqi List)</h2>
                  <p>Bills awaiting payment. Click green button to record received money.</p>
                </div>
                <div className="summary-pill orange">
                  Pending: <b>{money(summary?.outstanding || 0)}</b>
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

          {/* Module 9: Collections */}
          {page === 'Collections' && (
            <div>
              <div className="warehouse-summary-grid compact-grid">
                <div className="wh-card">
                  <span>Total Money Received</span>
                  <strong>{money(summary?.collected || 0)}</strong>
                  <small>Cash and digital total</small>
                </div>
                <div className="wh-card">
                  <span>Driver Cash Waiting</span>
                  <strong className="text-orange">{money(summary?.pending_cash_verification || 0)}</strong>
                  <small>Waiting for cashier to count</small>
                </div>
                <div className="wh-card">
                  <span>Total Payments</span>
                  <strong>{payments.length} Transactions</strong>
                  <small>Recorded in cash ledger</small>
                </div>
              </div>

              <section className="panel mt-3 table-card-panel">
                <div className="panel-head compact-head">
                  <div>
                    <h2>Cashier Ledger & Money Receipts</h2>
                    <p>Count cash submitted by drivers, verify it into the drawer, and print official money receipts.</p>
                  </div>
                </div>

                <div className="tablewrap scrollable-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Receipt No</th>
                        <th>Bill No</th>
                        <th>Amount</th>
                        <th>Payment Mode</th>
                        <th>Collected By</th>
                        <th>Time</th>
                        <th>Cash Verification</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(Array.isArray(payments) && payments.length > 0) ? (
                        payments.map(p => (
                          <tr key={p.id}>
                            <td className="billno">RCP-{String(p.id).padStart(5, '0')}</td>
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
                                  <ShieldCheck size={13}/> Count & Accept Cash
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
                                <Download size={13}/> Receipt
                              </a>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={8} className="empty">No payments received yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Module 10: Reports & Visual Analytics */}
          {page === 'Reports' && (
            <div className="reports-container">
              {/* Top Insights & Business Takeaways Banner */}
              <div className="insights-panel compact-insights">
                <div className="insights-header">
                  <Lightbulb size={18} className="text-orange"/>
                  <div>
                    <h3>Business Insights & Practical Tips</h3>
                    <p>Automated takeaways to help manage your transport business.</p>
                  </div>
                </div>
                <div className="insights-chips-grid">
                  {(insights?.key_insights || [
                    "Money Recovery Rate: Strong collections recorded this week.",
                    "Pending Collections: Keep following up on To-Pay bills.",
                    "Settlement: Ensure all driver cash is verified before evening closing."
                  ]).map((tip, i) => (
                    <div className="insight-card" key={i}>
                      <ChevronRight size={14} className="text-blue" />
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Visual Charts Grid */}
              <div className="charts-grid mt-3">
                {/* 1. Daily Revenue Bar Chart */}
                <section className="panel chart-card compact-chart">
                  <div className="panel-head compact-head">
                    <div>
                      <h2>7-Day Billed vs Collected Amount</h2>
                      <p>Compare total booked amount with cash received</p>
                    </div>
                  </div>
                  <div className="simple-bar-chart">
                    <div className="chart-legend">
                      <span className="legend-dot billed"></span> Total Billed
                      <span className="legend-dot collected" style={{ marginLeft: '14px' }}></span> Cash Collected
                    </div>
                    <div className="bars-wrapper">
                      {(insights?.daily_revenue || []).map((d, i) => {
                        const maxVal = Math.max(
                          ...(insights?.daily_revenue || []).map(x => Math.max(x.billed, x.collected)),
                          1000
                        );
                        const billedH = Math.min(100, Math.round((d.billed / maxVal) * 100));
                        const colH = Math.min(100, Math.round((d.collected / maxVal) * 100));
                        return (
                          <div className="bar-column" key={i}>
                            <div className="bars-pair">
                              <div className="bar billed" style={{ height: `${billedH}%` }} title={`Billed: ₹${d.billed}`}></div>
                              <div className="bar collected" style={{ height: `${colH}%` }} title={`Collected: ₹${d.collected}`}></div>
                            </div>
                            <span className="bar-label">{d.day}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 2. Payment Modes Split */}
                <section className="panel chart-card compact-chart">
                  <div className="panel-head compact-head">
                    <div>
                      <h2>Payment Mode Breakdown</h2>
                      <p>How your customers pay</p>
                    </div>
                  </div>
                  <div className="payment-modes-list">
                    {(insights?.payment_methods || []).map((m, i) => (
                      <div className="mode-row" key={i}>
                        <div className="mode-meta">
                          <b>{m.method}</b>
                          <span>{money(m.amount)} ({m.percentage}%)</span>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${m.method.toLowerCase().includes('cash') ? 'cash' : 'online'}`}
                            style={{ width: `${m.percentage}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Top Areas Ranking */}
                  <div className="top-areas-box mt-3">
                    <b>Top Delivery Routes</b>
                    <div className="top-areas-tags">
                      {(insights?.top_areas || []).map((a, i) => (
                        <span className="area-rank-tag" key={i}>
                          #{i+1} {a.area} ({a.count} bookings)
                        </span>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Footer */}
          <footer>
            CargoFlow Transport Operations System <span>·</span> v1.1.0 <span>·</span> High Density Workspace
          </footer>
        </div>
      </main>

      {/* --- MODAL 1: Bill Detail & Timeline --- */}
      {selectedBill && (
        <div className="modal-overlay" onClick={() => setSelectedBill(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Bill Details: {selectedBill.bill_number}</h2>
                <p>Consignor, consignee, cargo specifications and balance</p>
              </div>
              <button className="modal-close" onClick={() => setSelectedBill(null)}><X size={18}/></button>
            </div>

            <div className="modal-body">
              <div className="bill-detail-grid">
                <div>
                  <small>Sender (Bhejne Wala)</small>
                  <b>{selectedBill.sender}</b>
                </div>
                <div>
                  <small>Receiver (Paane Wala)</small>
                  <b>{selectedBill.receiver}</b>
                </div>
                <div>
                  <small>Delivery Area</small>
                  <b>{selectedBill.area}, {selectedBill.city}</b>
                </div>
                <div>
                  <small>Goods & Packages</small>
                  <b>{selectedBill.goods_description} ({selectedBill.quantity} Pieces)</b>
                </div>
                <div>
                  <small>Total Bill Amount</small>
                  <b className="text-blue">{money(selectedBill.total_freight)}</b>
                </div>
                <div>
                  <small>Paid So Far</small>
                  <b className="text-green">{money(selectedBill.paid)}</b>
                </div>
                <div>
                  <small>Pending Balance</small>
                  <b className="text-orange">{money(selectedBill.outstanding)}</b>
                </div>
                <div>
                  <small>Payment Type</small>
                  <b>{selectedBill.payment_terms} (Payer: {selectedBill.payer_name})</b>
                </div>
              </div>

              {selectedBill.pod_receiver_name && (
                <div className="pod-info-box">
                  <ShieldCheck size={18} className="text-green"/>
                  <div>
                    <b>Signed Bill Proof Verified</b>
                    <p>Received by: <b>{selectedBill.pod_receiver_name}</b> · {selectedBill.pod_remarks || 'Customer stamped and signed'}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <a
                href={`${API}/bills/${selectedBill.bill_number}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="primary-sm"
              >
                <Download size={14}/> Print Bill PDF
              </a>
              {selectedBill.outstanding > 0 && (
                <button
                  className="secondary"
                  onClick={() => {
                    setPaymentModalBill(selectedBill);
                    setSelectedBill(null);
                  }}
                >
                  <IndianRupee size={14}/> Collect Payment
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
                <h2>Collect Payment</h2>
                <p>Bill: <b>{paymentModalBill.bill_number}</b> · Receiver: {paymentModalBill.receiver}</p>
              </div>
              <button className="modal-close" onClick={() => setPaymentModalBill(null)}><X size={18}/></button>
            </div>

            <form onSubmit={handleRecordPayment}>
              <div className="modal-body formgrid tight-grid">
                <div className="wide payment-due-banner">
                  <span>Pending Balance (Baaqi):</span>
                  <strong>{money(paymentModalBill.outstanding)}</strong>
                </div>

                <label>
                  Amount Received (₹) *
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
                  How was it paid? *
                  <select name="payment_method">
                    <option value="Cash">Cash (To Driver or Counter)</option>
                    <option value="UPI">UPI (GooglePay / PhonePe / Paytm)</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </label>

                <label>
                  Collected By (Staff Name) *
                  <input name="collected_by" required defaultValue="Staff Counter" />
                </label>

                <label>
                  Transaction / UPI Ref No
                  <input name="transaction_ref" placeholder="Optional" />
                </label>

                <label className="wide">
                  Remarks / Notes
                  <input name="notes" placeholder="e.g. Paid at delivery site" />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setPaymentModalBill(null)}>Cancel</button>
                <button className="primary-sm" type="submit"><IndianRupee size={14}/> Save Payment</button>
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
                <h2>Verify Signed Delivery Bill (POD)</h2>
                <p>Bill: <b>{podModalBill.bill_number}</b> · Receiver: {podModalBill.receiver}</p>
              </div>
              <button className="modal-close" onClick={() => setPodModalBill(null)}><X size={18}/></button>
            </div>

            <form onSubmit={handleReconcilePOD}>
              <div className="modal-body formgrid tight-grid">
                <div className="wide pod-banner">
                  <ClipboardCheck size={18}/>
                  <div>
                    <b>Signed Bill Handover Check</b>
                    <small>Confirm customer signed the delivery copy and driver returned it to office.</small>
                  </div>
                </div>

                <label className="wide">
                  Who signed the bill? (Receiver Name) *
                  <input name="receiver_name" required defaultValue={podModalBill.receiver} placeholder="Person name who stamped/signed" />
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
                  <small>Leave 0 if customer did not pay cash or already paid</small>
                </label>

                <label>
                  Delivery Remarks
                  <input name="remarks" defaultValue="Goods delivered in good condition. Stamped." />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setPodModalBill(null)}>Cancel</button>
                <button className="primary-sm" type="submit"><Check size={14}/> Confirm Signed Delivery</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 4: Create Delivery Trip --- */}
      {createRunsheetOpen && (
        <div className="modal-overlay" onClick={() => setCreateRunsheetOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Make Delivery Trip Challan (DRS)</h2>
                <p>Send {runsheetSelectedBills.length} parcels with a driver and vehicle</p>
              </div>
              <button className="modal-close" onClick={() => setCreateRunsheetOpen(false)}><X size={18}/></button>
            </div>

            <form onSubmit={handleCreateRunsheet}>
              <div className="modal-body formgrid tight-grid">
                <label>
                  Vehicle *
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
                  Delivery Route / Area *
                  <input name="route_area" required placeholder="e.g. Vashi - Nerul Sector" />
                </label>

                <label className="wide">
                  Trip Notes (Optional)
                  <input name="notes" placeholder="Special delivery instructions" />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setCreateRunsheetOpen(false)}>Cancel</button>
                <button className="primary-sm" type="submit"><Truck size={14}/> Dispatch Trip & Print Challan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Reusable Bill Table with Sticky Header and Compact Padding
function BillTable({
  bills,
  onView,
  onPay,
  onReconcile,
  compactHeight = false
}: {
  bills: Bill[];
  onView: (b: Bill) => void;
  onPay: (b: Bill) => void;
  onReconcile: (b: Bill) => void;
  compactHeight?: boolean;
}) {
  return (
    <div className={`tablewrap scrollable-table-wrap ${compactHeight ? 'compact-height' : ''}`}>
      <table>
        <thead>
          <tr>
            <th>Bill No</th>
            <th>Receiver (Delivery Party)</th>
            <th>Area / City</th>
            <th>Goods & Pkgs</th>
            <th>Total Amount</th>
            <th>Paid</th>
            <th>Pending (Baaqi)</th>
            <th>Payment</th>
            <th>Delivery</th>
            <th>Signed Proof</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {(Array.isArray(bills) && bills.length > 0) ? (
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
                <td>
                  <b>{b.quantity} Pkgs</b>
                  <small className="sub-sender">{b.goods_description}</small>
                </td>
                <td><b>{money(b.total_freight)}</b></td>
                <td className="text-green">{money(b.paid)}</td>
                <td className={b.outstanding > 0 ? 'text-orange font-bold' : ''}>
                  {money(b.outstanding)}
                </td>
                <td>
                  <span className={`pill ${b.payment_status === 'Fully Paid' ? 'paid' : b.payment_status === 'Partially Paid' ? 'partial' : 'unpaid'}`}>
                    {b.payment_status === 'Fully Paid' ? 'Paid' : b.payment_status === 'Partially Paid' ? 'Half' : 'Pending'}
                  </span>
                </td>
                <td>
                  <span className={`pill-status ${b.delivery_status.toLowerCase().replace(/\s+/g, '-')}`}>
                    {b.delivery_status === 'In Warehouse' ? 'In Godown' : b.delivery_status}
                  </span>
                </td>
                <td>
                  <span className={`pill-pod ${b.bill_return_status.includes('Returned') ? 'pod-yes' : 'pod-no'}`}>
                    {b.bill_return_status.includes('Returned') ? '✓ Signed' : b.bill_return_status}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <a
                      href={`${API}/bills/${b.bill_number}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="action-icon-btn"
                      title="Download / Print Bill PDF"
                    >
                      <Download size={13}/>
                    </a>
                    <button className="action-icon-btn" onClick={() => onView(b)} title="View Details">
                      <Eye size={13}/>
                    </button>
                    {b.outstanding > 0 && (
                      <button className="action-icon-btn pay-btn" onClick={() => onPay(b)} title="Collect Payment">
                        <IndianRupee size={13}/>
                      </button>
                    )}
                    {b.bill_return_status === 'With Driver' && (
                      <button className="action-icon-btn pod-btn" onClick={() => onReconcile(b)} title="Verify Signed Bill & Collect Cash">
                        <ClipboardCheck size={13}/>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={11} className="empty">
                No transport bills found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
