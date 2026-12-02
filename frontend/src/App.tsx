import React, { useEffect, useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  LayoutDashboard, Users, PackagePlus, ReceiptText, Warehouse, Truck,
  ClipboardCheck, Wallet, IndianRupee, BarChart3, Settings, Search,
  Bell, ArrowUpRight, Boxes, CircleAlert, CheckCircle2, Download,
  Plus, Eye, ShieldCheck, RefreshCw, X, AlertTriangle, FileText,
  UserCheck, MapPin, Calendar, Clock, Check, Trash2, TrendingUp,
  PieChart as PieIcon, Lightbulb, ChevronRight, ZoomIn, ZoomOut,
  SlidersHorizontal, ChevronLeft, LogOut, Globe, Menu, Phone, Mail,
  Sun, Moon, Monitor
} from 'lucide-react';
import LandingPage from './LandingPage';

const API =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? `${window.location.origin}/api`
    : 'http://localhost:8000/api');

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
  booking_date?: string;
  total_freight: number;
  paid: number;
  outstanding: number;
  payment_status: string;
  delivery_status: string;
  bill_return_status: string;
  lifecycle_status: string;
  receiver: string;
  receiver_mobile?: string;
  sender: string;
  sender_mobile?: string;
  booking_party_id?: number;
  booking_party_name?: string;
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

interface Vehicle {
  id: number;
  vehicle_number: string;
  vehicle_type: string;
  driver_name: string;
  driver_mobile: string;
  is_active: boolean;
}

interface DispatchReturnSummary {
  runsheet_id: number;
  runsheet_number: string;
  date: string;
  vehicle_number: string;
  driver_name: string;
  driver_mobile: string;
  route_area: string;
  status: string;
  total_bills: number;
  bills_returned: number;
  bills_pending: number;
  items: Array<{
    runsheet_item_id: number;
    bill_id: number;
    bill_number: string;
    booking_number: string;
    receiver: string;
    receiver_mobile?: string;
    delivery_area: string;
    destination_city: string;
    total_freight: number;
    paid: number;
    outstanding: number;
    payment_terms: string;
    payment_status: string;
    delivery_status: string;
    item_delivery_status: string;
    bill_return_status: string;
    physical_returned: boolean;
    pod_receiver_name?: string;
    pod_remarks?: string;
  }>;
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
  active_dispatches?: number;
  ready_for_dispatch_bills?: number;
  bills_awaiting_reconciliation?: number;
  pending_cash_count?: number;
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
  delivery_pipeline?: {
    total: number;
    in_warehouse: number;
    dispatched: number;
    delivered: number;
    returned_physical: number;
    with_driver: number;
  };
  top_customers?: Array<{ name: string; bookings: number; billed: number; collected: number }>;
}

interface LocationItem {
  id: number;
  state: string;
  district: string;
  place: string;
}

interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: string;
  phone?: string;
  active: boolean;
}

function money(n: number | string) {
  const num = typeof n === 'string' ? parseFloat(n) : n;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num || 0);
}

function toTitleCase(str: string) {
  return str.replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase());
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
  ['Reports', BarChart3],
  ['Staff Accounts', ShieldCheck]
] as const;

const ROLE_NAV_MAP: Record<string, string[]> = {
  admin: ['Overview', 'Customers', 'New Booking', 'Bill Register', 'Warehouse', 'Dispatch', 'Bill Returns', 'Outstanding', 'Collections', 'Reports', 'Staff Accounts'],
  booking_clerk: ['Overview', 'Customers', 'New Booking', 'Bill Register', 'Warehouse', 'Dispatch', 'Bill Returns'],
  cashier: ['Overview', 'Bill Register', 'Bill Returns', 'Outstanding', 'Collections', 'Reports'],
  driver: ['Dispatch', 'Bill Returns']
};

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin / Owner',
  booking_clerk: 'Booking Clerk',
  cashier: 'Cashier (Accounts)',
  driver: 'Driver / Field Staff'
};

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('cf_token'));
  const [currentUser, setCurrentUser] = useState<{ id?: number; name: string; email: string; role: string } | null>(() => {
    try {
      const raw = localStorage.getItem('cf_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [viewMode, setViewMode] = useState<'landing' | 'app'>(() =>
    localStorage.getItem('cf_token') ? 'app' : 'landing'
  );
  const userRole = currentUser?.role || 'booking_clerk';
  const allowedPages = ROLE_NAV_MAP[userRole] || ['Overview'];

  const [page, setPage] = useState<string>(() => allowedPages[0] || 'Overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [goodsCatalog, setGoodsCatalog] = useState<GoodMaster[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [runsheets, setRunsheets] = useState<Runsheet[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [insights, setInsights] = useState<ReportInsights | null>(null);
  const [warehouseData, setWarehouseData] = useState<any>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [dispatchReturns, setDispatchReturns] = useState<DispatchReturnSummary[]>([]);
  const [agingData, setAgingData] = useState<{ days_0_7: number; days_8_15: number; days_16_30: number; days_30_plus: number; total: number } | null>(null);
  const [areaPerfData, setAreaPerfData] = useState<Array<{ area: string; total_shipments: number; total_freight: number; collected: number; outstanding: number }>>([]);
  
  // UI & View Adjustments
  const [query, setQuery] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [billDateFrom, setBillDateFrom] = useState('');
  const [billDateTo, setBillDateTo] = useState('');
  const [dashboardDateFilter, setDashboardDateFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL');
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  
  // User Screen Adjustable Controls
  const [zoomScale, setZoomScale] = useState<number>(() => {
    const saved = localStorage.getItem('cf_zoom');
    return saved ? Number(saved) : 100;
  });
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    const saved = localStorage.getItem('cf_compact');
    return saved !== null ? saved === 'true' : true;
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Modals & Detail States
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [billDetailData, setBillDetailData] = useState<any>(null);
  const [paymentModalBill, setPaymentModalBill] = useState<Bill | null>(null);
  const [podModalBill, setPodModalBill] = useState<any | null>(null);
  const [createRunsheetOpen, setCreateRunsheetOpen] = useState(false);
  const [runsheetSelectedBills, setRunsheetSelectedBills] = useState<number[]>([]);
  const [expandedRunsheetId, setExpandedRunsheetId] = useState<number | null>(null);
  const [loadingListOpen, setLoadingListOpen] = useState(false);
  const [warehouseAreaFilter, setWarehouseAreaFilter] = useState<string>('ALL');
  const [returnsDispatchFilter, setReturnsDispatchFilter] = useState<string>('ALL');
  const [selectedRunsheetVehicle, setSelectedRunsheetVehicle] = useState<string>('');
  const [runsheetDriverName, setRunsheetDriverName] = useState<string>('');
  const [runsheetDriverMobile, setRunsheetDriverMobile] = useState<string>('');

  // Customer Management States (with Cascading State -> District -> Place)
  const [customerFilterQuery, setCustomerFilterQuery] = useState('');
  const [selectedCustomerProfile, setSelectedCustomerProfile] = useState<Customer | null>(null);
  const [customerSummaryData, setCustomerSummaryData] = useState<any>(null);
  const [newCustomerDraft, setNewCustomerDraft] = useState({ name: '', mobile: '', email: '' });
  const [newCustomerAddresses, setNewCustomerAddresses] = useState<Array<Address & { state: string; district: string }>>([
    { label: 'Main Office / Shop', address_line: '', state: '', district: '', city: '', area: '', postal_code: '', is_default: true }
  ]);
  const [addAddressOpen, setAddAddressOpen] = useState(false);

  // Search & Autocomplete for Bookings (Zero Generic Pre-fills)
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [selectedBookingCustomer, setSelectedBookingCustomer] = useState<Customer | null>(null);
  const [senderNameInput, setSenderNameInput] = useState('');
  const [senderMobileInput, setSenderMobileInput] = useState('');
  const [receiverNameInput, setReceiverNameInput] = useState('');
  const [receiverMobileInput, setReceiverMobileInput] = useState('');
  const [deliveryAddressInput, setDeliveryAddressInput] = useState('');
  const [deliveryStateInput, setDeliveryStateInput] = useState('');
  const [deliveryDistrictInput, setDeliveryDistrictInput] = useState('');
  const [deliveryAreaInput, setDeliveryAreaInput] = useState('');
  const [destinationCityInput, setDestinationCityInput] = useState('');
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>('new');
  const [paymentTermsInput, setPaymentTermsInput] = useState('To Pay');
  const [payerMode, setPayerMode] = useState<'Receiver' | 'Sender' | 'Booking Customer' | 'Custom'>('Receiver');
  const [customPayerName, setCustomPayerName] = useState('');
  const [bookingPreviewOpen, setBookingPreviewOpen] = useState(false);
  const [bookingSaving, setBookingSaving] = useState(false);
  const [registerPage, setRegisterPage] = useState(1);
  const [registerPageSize, setRegisterPageSize] = useState(25);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [showAllAreas, setShowAllAreas] = useState(false);

  // Global Theme State ('dark' | 'light' | 'system'), defaulting to 'dark' (Obsidian Graphite)
  const [themeMode, setThemeMode] = useState<'dark' | 'light' | 'system'>(() => {
    try {
      const saved = localStorage.getItem('cf_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  useEffect(() => {
    const applyTheme = (mode: 'dark' | 'light' | 'system') => {
      const mq = typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
      const resolved = mode === 'system' ? (mq && mq.matches ? 'dark' : 'light') : mode;
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.setAttribute('data-theme-mode', mode);
      document.documentElement.style.colorScheme = resolved;
    };

    applyTheme(themeMode);
    try {
      localStorage.setItem('cf_theme', themeMode);
    } catch {
      // ignore storage errors
    }

    if (themeMode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => applyTheme('system');
    if (mq.addEventListener) {
      mq.addEventListener('change', onSystemChange);
      return () => mq.removeEventListener('change', onSystemChange);
    }
    mq.addListener(onSystemChange);
    return () => mq.removeListener(onSystemChange);
  }, [themeMode]);

  const resolvedTheme: 'dark' | 'light' = useMemo(() => {
    if (themeMode === 'light') return 'light';
    if (themeMode === 'dark') return 'dark';
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }, [themeMode]);
  const [lastCreatedBill, setLastCreatedBill] = useState<{ bill_number: string; total_amount: number } | null>(null);

  // New Booking Dynamic Items & Auto-Calculations (Starts clean, 0 default other charges)
  const [bookingItems, setBookingItems] = useState<GoodsItemRow[]>([
    { goods_name: '', package_type: 'Carton', quantity: 1, item_rate: 0, total_amount: 0, save_to_master: false }
  ]);
  const [savedPackings, setSavedPackings] = useState<string[]>(() => {
    const defaults = ['Carton', 'Bag', 'Box', 'Bundle', 'Bale', 'Drum', 'Crate', 'Piece', 'Tin', 'Roll'];
    try {
      const raw = localStorage.getItem('cf_packing_types');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.from(new Set([...defaults, ...(Array.isArray(parsed) ? parsed : [])]));
    } catch {
      return defaults;
    }
  });
  const [loadingCharge, setLoadingCharge] = useState<number>(0);
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [optionalWeight, setOptionalWeight] = useState<string>('');

  const authFetch = async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem('cf_token');
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> || {})
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 && token) {
      localStorage.removeItem('cf_token');
      localStorage.removeItem('cf_user');
      setAuthToken(null);
      setCurrentUser(null);
      setViewMode('landing');
    }
    return res;
  };

  // Initial Data Fetch
  const loadData = () => {
    authFetch(`${API}/reports/summary`).then(r => r.json()).then(d => setSummary(d && !d.detail ? d : null)).catch(() => {});
    authFetch(`${API}/reports/insights`).then(r => r.json()).then(d => setInsights(d && !d.detail ? d : null)).catch(() => {});
    authFetch(`${API}/bills`).then(r => r.json()).then(d => setBills(Array.isArray(d) ? d : [])).catch(() => setBills([]));
    authFetch(`${API}/customers`).then(r => r.json()).then(d => setCustomers(Array.isArray(d) ? d : [])).catch(() => setCustomers([]));
    authFetch(`${API}/goods`).then(r => r.json()).then(d => setGoodsCatalog(Array.isArray(d) ? d : [])).catch(() => setGoodsCatalog([]));
    authFetch(`${API}/locations`).then(r => r.json()).then(d => setLocations(Array.isArray(d) ? d : [])).catch(() => setLocations([]));
    authFetch(`${API}/warehouse/inventory`).then(r => r.json()).then(d => setWarehouseData(d && !d.detail ? d : null)).catch(() => {});
    authFetch(`${API}/dispatch/runsheets`).then(r => r.json()).then(d => setRunsheets(Array.isArray(d) ? d : [])).catch(() => setRunsheets([]));
    authFetch(`${API}/dispatch/vehicles`).then(r => r.json()).then(d => setVehicles(Array.isArray(d) ? d : [])).catch(() => setVehicles([]));
    authFetch(`${API}/returns/dispatches`).then(r => r.json()).then(d => setDispatchReturns(Array.isArray(d) ? d : [])).catch(() => setDispatchReturns([]));
    authFetch(`${API}/reports/aging`).then(r => r.json()).then(d => setAgingData(d && !d.detail ? d : null)).catch(() => {});
    authFetch(`${API}/reports/areas`).then(r => r.json()).then(d => setAreaPerfData(Array.isArray(d) ? d : [])).catch(() => setAreaPerfData([]));
    authFetch(`${API}/payments/collections-summary`).then(r => r.json()).then(d => setPayments(Array.isArray(d?.payments) ? d.payments : [])).catch(() => setPayments([]));
    if ((currentUser?.role || '') === 'admin') {
      authFetch(`${API}/auth/users`).then(r => r.json()).then(d => setStaffUsers(Array.isArray(d) ? d : [])).catch(() => setStaffUsers([]));
    }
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

  // Handle Goods Item Row Changes (Fixed bidirectional Qty <-> Rate <-> Amount sync)
  const updateItemRow = (index: number, field: keyof GoodsItemRow, value: any) => {
    const updated = [...bookingItems];
    const current = { ...updated[index], [field]: value };

    const qty = Math.max(0, Number(field === 'quantity' ? value : current.quantity) || 0);
    const rate = Math.max(0, Number(field === 'item_rate' ? value : current.item_rate) || 0);
    const total = Math.max(0, Number(field === 'total_amount' ? value : current.total_amount) || 0);

    if (field === 'quantity') {
      if (rate > 0) {
        current.total_amount = Math.round(qty * rate * 100) / 100;
      } else if (total > 0 && qty > 0) {
        current.item_rate = Math.round((total / qty) * 100) / 100;
      }
    } else if (field === 'item_rate') {
      current.total_amount = Math.round(qty * rate * 100) / 100;
    } else if (field === 'total_amount') {
      if (qty > 0) {
        current.item_rate = Math.round((total / qty) * 100) / 100;
      }
    }

    updated[index] = current;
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

  // Resolved Payer Name
  const resolvedPayerName = useMemo(() => {
    if (payerMode === 'Receiver') return receiverNameInput.trim() || 'Receiver';
    if (payerMode === 'Sender') return senderNameInput.trim() || 'Sender';
    if (payerMode === 'Booking Customer') return selectedBookingCustomer?.name || 'Booking Customer';
    return customPayerName.trim() || 'Receiver';
  }, [payerMode, receiverNameInput, senderNameInput, selectedBookingCustomer, customPayerName]);

  // Duplicate Customer Warnings
  const duplicateMatches = useMemo(() => {
    const n = newCustomerDraft.name.trim().toLowerCase();
    const m = newCustomerDraft.mobile.trim();
    const em = newCustomerDraft.email.trim().toLowerCase();
    if (!n && !m && !em) return [];
    return customers.filter(c => {
      const nameHit = n.length >= 3 && c.name.toLowerCase().includes(n);
      const mobHit = m.length >= 5 && c.mobile && c.mobile.includes(m);
      const emailHit = em.length >= 4 && c.email && c.email.toLowerCase() === em;
      return Boolean(nameHit || mobHit || emailHit);
    }).slice(0, 3);
  }, [customers, newCustomerDraft]);

  // Filtered Customers
  const filteredCustomers = useMemo(() => {
    const q = customerFilterQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.mobile && c.mobile.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      c.customer_code.toLowerCase().includes(q) ||
      (c.gst_number && c.gst_number.toLowerCase().includes(q))
    );
  }, [customers, customerFilterQuery]);

  // Dashboard Date-Filtered Recent Bills
  const dashboardRecentBills = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    return bills.filter(b => {
      if (dashboardDateFilter === 'ALL') return true;
      const bDateStr = (b.booking_date || b.created_at || '').slice(0, 10);
      if (!bDateStr) return true;
      if (dashboardDateFilter === 'TODAY') return bDateStr === todayStr;
      const diffDays = (now.getTime() - new Date(bDateStr).getTime()) / (1000 * 60 * 60 * 24);
      if (dashboardDateFilter === '7D') return diffDays <= 7;
      if (dashboardDateFilter === '30D') return diffDays <= 30;
      return true;
    }).slice(0, 8);
  }, [bills, dashboardDateFilter]);

  // Filtered Bills (Bill Register)
  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      const ql = query.trim().toLowerCase();
      const matchQ = !ql ||
        b.bill_number.toLowerCase().includes(ql) ||
        b.receiver.toLowerCase().includes(ql) ||
        b.sender.toLowerCase().includes(ql) ||
        (b.booking_party_name && b.booking_party_name.toLowerCase().includes(ql)) ||
        (b.sender_mobile && b.sender_mobile.toLowerCase().includes(ql)) ||
        (b.receiver_mobile && b.receiver_mobile.toLowerCase().includes(ql)) ||
        b.area.toLowerCase().includes(ql) ||
        b.city.toLowerCase().includes(ql);
      
      const matchDel = deliveryFilter === 'ALL' || b.delivery_status === deliveryFilter;
      const matchPay = paymentFilter === 'ALL' || b.payment_status === paymentFilter;

      const bDate = (b.booking_date || b.created_at || '').slice(0, 10);
      const matchFrom = !billDateFrom || (bDate && bDate >= billDateFrom);
      const matchTo = !billDateTo || (bDate && bDate <= billDateTo);

      return matchQ && matchDel && matchPay && matchFrom && matchTo;
    });
  }, [bills, query, deliveryFilter, paymentFilter, billDateFrom, billDateTo]);

  useEffect(() => {
    setRegisterPage(1);
  }, [query, deliveryFilter, paymentFilter, billDateFrom, billDateTo, registerPageSize]);

  const registerStats = useMemo(() => {
    let totalFreight = 0;
    let paidCount = 0;
    let pendingCount = 0;
    for (const b of filteredBills) {
      totalFreight += Number(b.total_freight) || 0;
      if (b.payment_status === 'Fully Paid') paidCount += 1;
      else pendingCount += 1;
    }
    return { totalFreight, paidCount, pendingCount };
  }, [filteredBills]);

  const registerTotalPages = Math.max(1, Math.ceil(filteredBills.length / registerPageSize));
  const paginatedBills = useMemo(() => {
    const start = (registerPage - 1) * registerPageSize;
    return filteredBills.slice(start, start + registerPageSize);
  }, [filteredBills, registerPage, registerPageSize]);

  // Open Detailed Bill Modal (fetches full lifecycle, runsheet & audit history)
  const openBillDetail = async (b: Bill) => {
    setSelectedBill(b);
    setBillDetailData(null);
    try {
      const r = await authFetch(`${API}/bills/${b.bill_number}`);
      if (r.ok) {
        const d = await r.json();
        setBillDetailData(d);
      }
    } catch {
      // Fallback to summary bill fields already displayed
    }
  };

  // Helper: Auto-fill ALL required receiver & delivery location fields from a saved customer address
  const applySavedAddress = (addr: Address, cust?: Customer | null) => {
    setAddressMode('saved');
    setDeliveryAddressInput(addr.address_line || '');
    setDeliveryAreaInput(addr.area || '');
    setDestinationCityInput(addr.city || '');

    let resolvedDistrict = '';
    let resolvedState = '';
    if (addr.city && addr.city.includes(',')) {
      const parts = addr.city.split(',').map(s => s.trim());
      resolvedDistrict = parts[0] || '';
      resolvedState = parts[1] || '';
    } else {
      const match = locations.find(
        l =>
          (addr.area && l.place.toLowerCase() === addr.area.toLowerCase()) ||
          (addr.city && l.district.toLowerCase() === addr.city.toLowerCase())
      );
      if (match) {
        resolvedDistrict = match.district;
        resolvedState = match.state;
      } else {
        resolvedDistrict = addr.city || '';
      }
    }
    setDeliveryStateInput(resolvedState);
    setDeliveryDistrictInput(resolvedDistrict);

    if (cust) {
      if (!receiverNameInput.trim()) setReceiverNameInput(cust.name || '');
      if (!receiverMobileInput.trim() && cust.mobile) setReceiverMobileInput(cust.mobile);
    }
  };

  // Helper to auto-save new State -> District -> Place if not in catalog
  const saveLocationIfNew = async (state: string, district: string, place: string) => {
    const st = state.trim();
    const dt = district.trim();
    const pl = place.trim();
    if (!st || !dt || !pl) return;
    const exists = locations.some(
      l =>
        l.state.toLowerCase() === st.toLowerCase() &&
        l.district.toLowerCase() === dt.toLowerCase() &&
        l.place.toLowerCase() === pl.toLowerCase()
    );
    if (!exists) {
      try {
        await authFetch(`${API}/locations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: st, district: dt, place: pl })
        });
      } catch {
        // ignore non-blocking save
      }
    }
  };

  // Select Customer to view profile, bookings & balance
  const selectCustomerProfile = async (c: Customer) => {
    setSelectedCustomerProfile(c);
    setCustomerSummaryData(null);
    try {
      const r = await authFetch(`${API}/customers/${c.id}/summary`);
      if (r.ok) {
        const d = await r.json();
        setCustomerSummaryData(d);
      }
    } catch {
      // ignore
    }
  };

  // Add Extra Address to Existing Customer
  const handleAddCustomerAddress = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCustomerProfile) return;
    const fd = new FormData(e.currentTarget);
    const payload = {
      label: String(fd.get('label') || 'Branch / Godown'),
      address_line: String(fd.get('address_line')),
      area: String(fd.get('area')),
      city: String(fd.get('city') || ''),
      postal_code: String(fd.get('postal_code') || '') || null,
      is_default: false
    };
    try {
      const r = await authFetch(`${API}/customers/${selectedCustomerProfile.id}/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!r.ok) {
        const errD = await r.json().catch(() => ({}));
        throw new Error(errD.detail || 'Could not add address');
      }
      showNotice('New delivery/office address saved to customer!');
      setAddAddressOpen(false);
      loadData();
      const updatedRes = await authFetch(`${API}/customers/${selectedCustomerProfile.id}`);
      if (updatedRes.ok) setSelectedCustomerProfile(await updatedRes.json());
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Customer Form Submit
  const handleCreateCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const validAddresses = newCustomerAddresses.filter(a => a.address_line.trim() && a.area.trim());
    if (validAddresses.length === 0) {
      showNotice('Please enter at least one complete address, district, and place', 'error');
      return;
    }

    // Auto-save any newly typed State/District/Place
    for (const addr of validAddresses) {
      await saveLocationIfNew(addr.state, addr.district, addr.area);
    }

    const formattedAddresses = validAddresses.map(a => ({
      label: a.label || 'Main Office / Shop',
      address_line: a.address_line.trim(),
      area: a.area.trim(),
      city: [a.district.trim(), a.state.trim()].filter(Boolean).join(', ') || a.city.trim(),
      postal_code: a.postal_code || null,
      is_default: a.is_default
    }));

    const payload = {
      name: String(fd.get('name')),
      customer_type: String(fd.get('customer_type')),
      mobile: String(fd.get('mobile') || '').trim() || null,
      email: String(fd.get('email') || '').trim() || null,
      gst_number: String(fd.get('gst_number') || '').trim() || null,
      credit_limit: Number(fd.get('credit_limit')) || 50000,
      notes: String(fd.get('notes') || '').trim() || null,
      addresses: formattedAddresses
    };

    try {
      const r = await authFetch(`${API}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Failed to save customer');
      showNotice(`Customer "${d.name}" registered! Internal ID: ${d.customer_code}`);
      (e.target as HTMLFormElement).reset();
      setNewCustomerDraft({ name: '', mobile: '', email: '' });
      setNewCustomerAddresses([
        { label: 'Main Office / Shop', address_line: '', state: '', district: '', city: '', area: '', postal_code: '', is_default: true }
      ]);
      loadData();
      selectCustomerProfile(d);
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Booking Form Submit (Supports Save, Save & Print)
  const submitBookingAction = async (mode: 'save' | 'print') => {
    if (!selectedBookingCustomer) {
      showNotice('Please select a Booking Customer (Account / Party) first', 'error');
      return;
    }
    if (!senderNameInput.trim() || !receiverNameInput.trim() || !deliveryAddressInput.trim() || !deliveryAreaInput.trim()) {
      showNotice('Please complete Sender, Receiver, Delivery Address, and Delivery Place', 'error');
      return;
    }
    if (bookingItems.length === 0 || !bookingItems[0].goods_name.trim()) {
      showNotice('Please enter at least one goods item', 'error');
      return;
    }

    // Auto-save newly typed State -> District -> Place if not in catalog
    await saveLocationIfNew(deliveryStateInput, deliveryDistrictInput, deliveryAreaInput);

    // Auto-save any newly typed packing types for future bookings
    const newPackings = bookingItems
      .map(it => it.package_type.trim())
      .filter(p => p && !savedPackings.some(sp => sp.toLowerCase() === p.toLowerCase()));
    if (newPackings.length > 0) {
      const merged = Array.from(new Set([...savedPackings, ...newPackings]));
      setSavedPackings(merged);
      localStorage.setItem('cf_packing_types', JSON.stringify(merged));
    }

    const cityJoined = [deliveryDistrictInput.trim(), deliveryStateInput.trim()].filter(Boolean).join(', ') || destinationCityInput.trim();

    const payload = {
      booking_party_id: selectedBookingCustomer.id,
      sender_name: senderNameInput.trim(),
      sender_mobile: senderMobileInput.trim() || null,
      receiver_name: receiverNameInput.trim(),
      receiver_mobile: receiverMobileInput.trim() || null,
      delivery_address: deliveryAddressInput.trim(),
      destination_city: cityJoined || deliveryAreaInput.trim(),
      delivery_area: deliveryAreaInput.trim(),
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
      payment_terms: paymentTermsInput,
      payer_name: resolvedPayerName
    };

    setBookingSaving(true);
    try {
      const r = await authFetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Could not create booking');
      showNotice(`Booking Saved! Bill: ${d.bill_number} · Total: ${money(d.total_amount)}`);
      setLastCreatedBill({ bill_number: d.bill_number, total_amount: d.total_amount });
      setBookingPreviewOpen(false);
      setSelectedBookingCustomer(null);
      setCustomerSearch('');
      setSenderNameInput('');
      setSenderMobileInput('');
      setReceiverNameInput('');
      setReceiverMobileInput('');
      setDeliveryAddressInput('');
      setDeliveryStateInput('');
      setDeliveryDistrictInput('');
      setDeliveryAreaInput('');
      setDestinationCityInput('');
      setBookingItems([{ goods_name: '', package_type: 'Carton', quantity: 1, item_rate: 0, total_amount: 0, save_to_master: false }]);
      setLoadingCharge(0);
      setDeliveryFee(0);
      setOptionalWeight('');
      loadData();

      if (mode === 'print') {
        window.open(`${API}/bills/${d.bill_number}/pdf`, '_blank');
      }
    } catch (err: any) {
      showNotice(err.message, 'error');
    } finally {
      setBookingSaving(false);
    }
  };

  const handleCreateBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitBookingAction('save');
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
      const r = await authFetch(`${API}/payments/bills/${paymentModalBill.bill_number}`, {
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

  // Handle Bill Return & Reconciliation (Actual company workflow: driver brings ALL bills back)
  const handleReconcilePOD = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!podModalBill) return;
    const fd = new FormData(e.currentTarget);
    const payAmt = Number(fd.get('payment_amount')) || 0;
    const outcome = String(fd.get('delivery_status') || 'Delivered');
    const physicalReturned = fd.get('physical_bill_returned') === 'on';
    const podCollected = outcome === 'Delivered' && fd.get('pod_collected') === 'on';

    const payload = {
      bill_id: podModalBill.bill_id || podModalBill.id,
      delivery_status: outcome,
      pod_collected: podCollected,
      physical_bill_returned: physicalReturned,
      receiver_name: String(fd.get('receiver_name') || ''),
      remarks: String(fd.get('remarks') || ''),
      payment_amount: payAmt,
      payment_method: String(fd.get('payment_method') || 'Cash')
    };

    try {
      const r = await authFetch(`${API}/returns/reconcile/${podModalBill.bill_number}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Reconciliation failed');
      showNotice(`Bill ${podModalBill.bill_number} reconciled: ${d.delivery_status} (${d.bill_return_status})`);
      setPodModalBill(null);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Handle Cash Verification by Cashier
  const handleVerifyCash = async (paymentId: number) => {
    try {
      const r = await authFetch(`${API}/payments/${paymentId}/verify-cash`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified_by: currentUser?.name || 'Cashier', notes: 'Cash counted in drawer' })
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
      vehicle_number: selectedRunsheetVehicle || String(fd.get('vehicle_number')),
      driver_name: runsheetDriverName.trim(),
      driver_mobile: runsheetDriverMobile.trim(),
      route_area: String(fd.get('route_area')),
      bill_ids: runsheetSelectedBills,
      notes: String(fd.get('notes') || '') || null
    };

    try {
      const r = await authFetch(`${API}/dispatch/runsheets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Dispatch failed');
      showNotice(`Trip ${d.runsheet_number} created with ${d.total_bills} bills dispatched!`);
      setCreateRunsheetOpen(false);
      setRunsheetSelectedBills([]);
      setSelectedRunsheetVehicle('');
      setRunsheetDriverName('');
      setRunsheetDriverMobile('');
      loadData();
      setPage('Dispatch');
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Admin: Create or Toggle Staff User
  const handleCreateStaffUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name')),
      email: String(fd.get('email')),
      password: String(fd.get('password')),
      role: String(fd.get('role')),
      phone: String(fd.get('phone') || '') || null
    };
    try {
      const r = await authFetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Could not create staff user');
      showNotice(`Staff account "${d.name}" (${ROLE_LABELS[d.role] || d.role}) created!`);
      (e.target as HTMLFormElement).reset();
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  const handleToggleStaffUser = async (userId: number) => {
    try {
      const r = await authFetch(`${API}/auth/users/${userId}/toggle`, { method: 'PATCH' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Action failed');
      showNotice(`Account ${d.email} is now ${d.active ? 'Active' : 'Disabled'}.`);
      loadData();
    } catch (err: any) {
      showNotice(err.message, 'error');
    }
  };

  // Clean Enterprise Summary Cards
  const statCards = [
    { title: 'Total Bookings', value: summary?.bookings ?? '—', sub: `${summary?.customers ?? 0} registered parties · ${summary?.bills ?? 0} bills`, icon: PackagePlus, color: 'blue' },
    { title: 'Total Freight Billed', value: summary ? money(summary.total_freight) : '—', sub: 'Gross transport billing', icon: IndianRupee, color: 'purple' },
    { title: 'Money Collected', value: summary ? money(summary.collected) : '—', sub: 'Cash, UPI & bank receipts', icon: CheckCircle2, color: 'green' },
    { title: 'Outstanding Amount', value: summary ? money(summary.outstanding) : '—', sub: `${(summary?.unpaid_bills ?? 0) + (summary?.partial_bills ?? 0)} bills pending collection`, icon: CircleAlert, color: 'orange' },
  ];

  const canEditBookings = userRole === 'admin' || userRole === 'booking_clerk';
  const canCollectCash = userRole === 'admin' || userRole === 'cashier';
  const canReconcileReturns = userRole === 'admin' || userRole === 'booking_clerk' || userRole === 'cashier';

  const navigateTo = (targetPage: string) => {
    if (!allowedPages.includes(targetPage)) {
      showNotice(`Your role (${ROLE_LABELS[userRole] || userRole}) does not have access to ${targetPage}.`, 'info');
      return;
    }
    setPage(targetPage);
    setQuery('');
  };

  const handleLoginSuccess = (token: string, user: any) => {
    localStorage.setItem('cf_token', token);
    if (user) {
      localStorage.setItem('cf_user', JSON.stringify(user));
      setCurrentUser(user);
      const userAllowed = ROLE_NAV_MAP[user.role] || ['Overview'];
      setPage(userAllowed[0] || 'Overview');
    }
    setAuthToken(token);
    setViewMode('app');
    loadData();
  };

  const handleLogout = () => {
    localStorage.removeItem('cf_token');
    localStorage.removeItem('cf_user');
    setAuthToken(null);
    setCurrentUser(null);
    setViewMode('landing');
  };

  if (viewMode === 'landing' || !authToken) {
    return (
      <LandingPage
        apiBase={API}
        isAuthenticated={Boolean(authToken)}
        onLoginSuccess={handleLoginSuccess}
        onEnterApp={() => setViewMode('app')}
        themeMode={themeMode}
        resolvedTheme={resolvedTheme}
        onThemeChange={setThemeMode}
      />
    );
  }

  return (
    <div className={`shell ${isCompact ? 'compact-mode' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${mobileNavOpen ? 'mobile-nav-open' : ''}`}>
      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />
      )}

      {/* Sidebar */}
      <aside className="sidebar" aria-label="Primary Navigation">
        <div className="brand">
          <img
            src={resolvedTheme === 'light' ? '/cargoflow-logo.png' : '/cargoflow-logo-sidebar.png'}
            alt="CargoFlow Transport Operations Management"
            className={sidebarCollapsed ? 'brand-logo-mini' : 'brand-logo-img'}
          />
          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close Navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {[
            { group: 'OPERATIONS', items: ['Overview', 'Customers', 'New Booking', 'Bill Register'] },
            { group: 'LOGISTICS', items: ['Warehouse', 'Dispatch', 'Bill Returns'] },
            { group: 'FINANCE & ADMIN', items: ['Outstanding', 'Collections', 'Reports', 'Staff Accounts'] }
          ].map(section => {
            const visibleItems = navItems.filter(
              ([label]) => section.items.includes(label) && allowedPages.includes(label)
            );
            if (visibleItems.length === 0) return null;
            return (
              <div className="nav-group" key={section.group}>
                <div className="workspace">{section.group}</div>
                {visibleItems.map(([label, Icon]) => {
                  let badge = null;
                  if (label === 'Outstanding' && summary?.unpaid_bills) badge = summary.unpaid_bills;
                  if (label === 'Warehouse' && summary?.in_warehouse_bills) badge = summary.in_warehouse_bills;
                  if (label === 'Bill Returns' && summary?.unreturned_bills) badge = summary.unreturned_bills;

                  const displayLabel =
                    label === 'Outstanding' ? 'Pending Balance' :
                    label === 'Bill Returns' ? 'Bill Returns & Reconciliation' :
                    label === 'Collections' ? 'Cashier Desk' : label;

                  return (
                    <button
                      type="button"
                      key={label}
                      className={`navitem ${page === label ? 'active' : ''}`}
                      onClick={() => {
                        setPage(label);
                        setQuery('');
                        setMobileNavOpen(false);
                      }}
                      title={displayLabel}
                    >
                      <Icon size={17} className="navitem-icon" />
                      <span className="navitem-text">{displayLabel}</span>
                      {badge ? <i>{badge}</i> : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">{(currentUser?.name || userRole).slice(0, 2).toUpperCase()}</div>
            <div className="profile-text">
              <b>{currentUser?.name || ROLE_LABELS[userRole] || userRole}</b>
              <small>{ROLE_LABELS[userRole] || userRole}</small>
            </div>
          </div>

          <div className="sidebar-footer-links">
            <button type="button" className="sidebar-foot-btn" onClick={() => setViewMode('landing')} title="Public Website">
              <Globe size={14} /> <span className="navitem-text">Website</span>
            </button>
            <button type="button" className="sidebar-foot-btn logout" onClick={handleLogout} title="Sign Out">
              <LogOut size={14} /> <span className="navitem-text">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main">
        {/* Topbar with Mobile Drawer Trigger, Breadcrumb & Workspace Controls */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Navigation Menu"
            >
              <Menu size={18} />
            </button>
            <div className="breadcrumb">
              <span className="crumb">Office Workspace</span>
              <span className="slash">/</span>
              <b>{page === 'Bill Returns' ? 'Bill Returns & Reconciliation' : page}</b>
            </div>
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

            <div className="theme-switcher" role="group" aria-label="Theme mode">
              <button
                type="button"
                className={`theme-btn ${themeMode === 'dark' ? 'active' : ''}`}
                onClick={() => setThemeMode('dark')}
                aria-pressed={themeMode === 'dark'}
                title="Obsidian Graphite (Dark Theme)"
              >
                <Moon size={13} />
                <span className="theme-btn-label">Dark</span>
              </button>
              <button
                type="button"
                className={`theme-btn ${themeMode === 'light' ? 'active' : ''}`}
                onClick={() => setThemeMode('light')}
                aria-pressed={themeMode === 'light'}
                title="Porcelain Slate (Light Theme)"
              >
                <Sun size={13} />
                <span className="theme-btn-label">Light</span>
              </button>
              <button
                type="button"
                className={`theme-btn ${themeMode === 'system' ? 'active' : ''}`}
                onClick={() => setThemeMode('system')}
                aria-pressed={themeMode === 'system'}
                title="Match System Theme"
              >
                <Monitor size={13} />
                <span className="theme-btn-label">System</span>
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
              <span className="user-pill">{ROLE_LABELS[userRole] || userRole}</span>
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
            <div className="page-enter cf-overview-page">
              <header className="cf-ov-header">
                <div className="cf-ov-header-left">
                  <span className="cf-ov-eyebrow">
                    <span className="cf-ov-live-dot" aria-hidden="true" />
                    Operations Command Center
                  </span>
                  <h1>Transport Operations Dashboard</h1>
                  <p>Live operational overview from bookings, godown staging, dispatches, returns, and cash ledger.</p>
                </div>
                <div className="cf-ov-datechip">
                  <Calendar size={14} />
                  <span>{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</span>
                </div>
              </header>

              {/* Financial & Booking KPIs */}
              <section className="cf-ov-kpi-grid" aria-label="Financial and booking KPIs">
                {statCards.map((c, i) => (
                  <div className={`cf-ov-kpi-card kpi-${c.color}`} key={i}>
                    <div className="cf-ov-kpi-top">
                      <span className="cf-ov-kpi-title">{c.title}</span>
                      <div className={`cf-ov-kpi-icon ${c.color}`}><c.icon size={16} /></div>
                    </div>
                    <strong className="cf-ov-kpi-value">{c.value}</strong>
                    <small className="cf-ov-kpi-sub">{c.sub}</small>
                  </div>
                ))}
              </section>

              {/* Operational Summary (7 Live DB Metrics) */}
              <section className="cf-ov-panel">
                <div className="cf-ov-panel-head">
                  <div>
                    <h2>Operational Summary</h2>
                    <p>Real-time pipeline across warehouse, dispatch, bill returns, and cashier verification</p>
                  </div>
                </div>
                <div className="cf-ov-pipeline-layout">
                  <div className="cf-ov-pipeline-group">
                    <div className="cf-ov-group-label">
                      <span>Godown · Dispatch · Physical Returns</span>
                      <span>5 Live Stages</span>
                    </div>
                    <div className="cf-ov-ops-row-5">
                      <button className="cf-ov-tile" onClick={() => navigateTo('Warehouse')}>
                        <span className="cf-ov-tile-label">Goods Pending Sorting</span>
                        <strong className="text-blue">{summary?.in_warehouse_bills ?? 0}</strong>
                        <small>In godown awaiting sorting</small>
                      </button>
                      <button className="cf-ov-tile" onClick={() => navigateTo('Warehouse')}>
                        <span className="cf-ov-tile-label">Ready for Dispatch</span>
                        <strong className="text-blue">{summary?.ready_for_dispatch_bills ?? summary?.in_warehouse_bills ?? 0}</strong>
                        <small>Staged for vehicle loading</small>
                      </button>
                      <button className="cf-ov-tile" onClick={() => navigateTo('Dispatch')}>
                        <span className="cf-ov-tile-label">Active Dispatches</span>
                        <strong className="text-purple">{summary?.active_dispatches ?? runsheets.filter(r => r.status === 'Dispatched').length}</strong>
                        <small>Vehicles currently on road</small>
                      </button>
                      <button className="cf-ov-tile" onClick={() => navigateTo('Bill Returns')}>
                        <span className="cf-ov-tile-label">Physical Bills Awaiting Return</span>
                        <strong className="text-orange">{summary?.unreturned_bills ?? 0}</strong>
                        <small>Out with drivers</small>
                      </button>
                      <button className="cf-ov-tile" onClick={() => navigateTo('Bill Returns')}>
                        <span className="cf-ov-tile-label">Bills Awaiting Reconciliation</span>
                        <strong className="text-orange">{summary?.bills_awaiting_reconciliation ?? summary?.unreturned_bills ?? 0}</strong>
                        <small>Pending office check-in</small>
                      </button>
                    </div>
                  </div>

                  <div className="cf-ov-pipeline-group">
                    <div className="cf-ov-group-label">
                      <span>Receivables &amp; Cash Control</span>
                      <span>2 Finance Checks</span>
                    </div>
                    <div className="cf-ov-ops-row-2">
                      <button className="cf-ov-tile tile-finance" onClick={() => navigateTo('Outstanding')}>
                        <span className="cf-ov-tile-label">Outstanding Collections</span>
                        <strong className="text-orange">{money(summary?.outstanding ?? 0)}</strong>
                        <small>{(summary?.unpaid_bills ?? 0) + (summary?.partial_bills ?? 0)} unpaid/partial bills</small>
                      </button>
                      <button className="cf-ov-tile tile-finance" onClick={() => navigateTo('Collections')}>
                        <span className="cf-ov-tile-label">Cash Awaiting Verification</span>
                        <strong className="text-green">{money(summary?.pending_cash_verification ?? 0)}</strong>
                        <small>{summary?.pending_cash_count ?? 0} driver deposits</small>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Main Command Grid: Recent Bills & Quick Operations */}
              <div className="cf-ov-main-grid">
                <section className="cf-ov-panel">
                  <div className="cf-ov-panel-head">
                    <div>
                      <h2>Recent Bills Generated</h2>
                      <p>Filter recent transport bills by date range</p>
                    </div>
                    <div className="row-actions">
                      <div className="cf-ov-filter-group">
                        {([['ALL', 'All'], ['TODAY', 'Today'], ['7D', '7 Days'], ['30D', '30 Days']] as const).map(([k, lbl]) => (
                          <button
                            key={k}
                            className={`cf-ov-filter-pill ${dashboardDateFilter === k ? 'active' : ''}`}
                            onClick={() => setDashboardDateFilter(k)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <button className="cf-ov-see-all" onClick={() => setPage('Bill Register')}>
                        See all <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </div>
                  <BillTable
                    bills={dashboardRecentBills}
                    onView={openBillDetail}
                    onPay={setPaymentModalBill}
                    onReconcile={setPodModalBill}
                    compactHeight={true}
                  />
                </section>

                <section className="cf-ov-panel">
                  <div className="cf-ov-panel-head">
                    <div>
                      <h2>Quick Operations</h2>
                      <p>Daily desk shortcuts</p>
                    </div>
                  </div>
                  <div className="cf-ov-quick-list">
                    {canEditBookings && (
                      <button className="cf-ov-quick-btn" onClick={() => navigateTo('New Booking')}>
                        <div className="cf-ov-q-icon purple"><PackagePlus size={16} /></div>
                        <div className="cf-ov-q-text">
                          <b>Create New Bill (Booking)</b>
                          <small>Multiple goods, auto-calculating total</small>
                        </div>
                        <ArrowUpRight size={14} className="cf-ov-q-arrow" />
                      </button>
                    )}
                    {canEditBookings && (
                      <button className="cf-ov-quick-btn" onClick={() => navigateTo('Warehouse')}>
                        <div className="cf-ov-q-icon blue"><Warehouse size={16} /></div>
                        <div className="cf-ov-q-text">
                          <b>Godown / Loading Staging</b>
                          <small>Area sorting &amp; loading lists</small>
                        </div>
                        <ArrowUpRight size={14} className="cf-ov-q-arrow" />
                      </button>
                    )}
                    <button className="cf-ov-quick-btn" onClick={() => navigateTo('Bill Returns')}>
                      <div className="cf-ov-q-icon orange"><ClipboardCheck size={16} /></div>
                      <div className="cf-ov-q-text">
                        <b>Bill Returns &amp; Reconciliation</b>
                        <small>Check in all driver bills &amp; outcomes</small>
                      </div>
                      <ArrowUpRight size={14} className="cf-ov-q-arrow" />
                    </button>
                    {canCollectCash && (
                      <button className="cf-ov-quick-btn" onClick={() => navigateTo('Collections')}>
                        <div className="cf-ov-q-icon green"><IndianRupee size={16} /></div>
                        <div className="cf-ov-q-text">
                          <b>Cashier Deposit Desk</b>
                          <small>Verify driver cash &amp; print receipts</small>
                        </div>
                        <ArrowUpRight size={14} className="cf-ov-q-arrow" />
                      </button>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Module 2: Customers */}
          {page === 'Customers' && (
            <div className="page-enter cf-customers-page">
              <header className="cf-cust-header">
                <div className="cf-cust-header-left">
                  <span className="cf-cust-eyebrow">Party &amp; Records Directory</span>
                  <h1>Customers &amp; Party Management</h1>
                  <p>Register transport parties, manage multi-branch delivery addresses, and review account balances.</p>
                </div>
              </header>

              <div className="cf-cust-grid">
                {/* LEFT: Customer Registration Form */}
                <section className="cf-cust-panel">
                  <div className="cf-cust-panel-head">
                    <div>
                      <h2>Register Customer / Party</h2>
                      <p>Mobile and email are optional — an internal Customer ID (CUS-...) is auto-assigned.</p>
                    </div>
                  </div>

                  {duplicateMatches.length > 0 && (
                    <div className="cf-cust-dup-box">
                      <AlertTriangle size={16} />
                      <div>
                        <b>Possible Duplicate Customer Found:</b>
                        <div className="cf-cust-dup-list">
                          {duplicateMatches.map(m => (
                            <button
                              type="button"
                              key={m.id}
                              className="cf-cust-dup-chip"
                              onClick={() => selectCustomerProfile(m)}
                            >
                              {m.name} ({m.customer_code}) {m.mobile ? `· ${m.mobile}` : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <form className="cf-cust-form" onSubmit={handleCreateCustomer}>
                    <div className="cf-cust-section">
                      <div className="cf-cust-section-head">
                        <span className="cf-cust-section-title">1. Basic Party Information</span>
                      </div>
                      <div className="cf-cust-formgrid">
                        <label className="wide">
                          Party / Shop / Business Name *
                          <input
                            name="name"
                            required
                            value={newCustomerDraft.name}
                            onChange={e => setNewCustomerDraft({ ...newCustomerDraft, name: toTitleCase(e.target.value) })}
                            placeholder="e.g. Sharma Kirana Store / Balaji Hardware"
                          />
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
                          Credit Limit (₹)
                          <input name="credit_limit" type="number" defaultValue="50000" min="0" />
                        </label>
                      </div>
                    </div>

                    <div className="cf-cust-section">
                      <div className="cf-cust-section-head">
                        <span className="cf-cust-section-title">2. Contact &amp; Tax Details (Optional)</span>
                      </div>
                      <div className="cf-cust-formgrid">
                        <label>
                          Mobile Number (Optional)
                          <input
                            name="mobile"
                            value={newCustomerDraft.mobile}
                            onChange={e => setNewCustomerDraft({ ...newCustomerDraft, mobile: e.target.value })}
                            placeholder="Optional — leave blank if unavailable"
                          />
                        </label>
                        <label>
                          Email Address (Optional)
                          <input
                            name="email"
                            type="email"
                            value={newCustomerDraft.email}
                            onChange={e => setNewCustomerDraft({ ...newCustomerDraft, email: e.target.value })}
                            placeholder="Optional"
                          />
                        </label>
                        <label className="wide">
                          GST Number (Optional)
                          <input name="gst_number" placeholder="Optional" />
                        </label>
                      </div>
                    </div>

                    <div className="cf-cust-section">
                      <div className="cf-cust-section-head">
                        <span className="cf-cust-section-title">3. Saved Addresses ({newCustomerAddresses.length})</span>
                        <button
                          type="button"
                          className="cf-cust-add-btn"
                          onClick={() =>
                            setNewCustomerAddresses([
                              ...newCustomerAddresses,
                              { label: `Branch ${newCustomerAddresses.length + 1}`, address_line: '', state: '', district: '', city: '', area: '', postal_code: '', is_default: false }
                            ])
                          }
                        >
                          <Plus size={13} /> Add Address
                        </button>
                      </div>

                      {newCustomerAddresses.map((addr, idx) => (
                        <div className="cf-cust-addr-block" key={idx}>
                          <div className="cf-cust-addr-head">
                            <b>Address #{idx + 1}</b>
                            {newCustomerAddresses.length > 1 && (
                              <button
                                type="button"
                                className="cf-cust-del-btn"
                                onClick={() => setNewCustomerAddresses(newCustomerAddresses.filter((_, i) => i !== idx))}
                                title="Remove Address"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                          <div className="cf-cust-formgrid">
                            <label>
                              Address Label
                              <input
                                value={addr.label}
                                onChange={e => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], label: e.target.value };
                                  setNewCustomerAddresses(next);
                                }}
                                placeholder="Main Shop / Godown"
                              />
                            </label>
                            <label>
                              State *
                              <SuggestInput
                                required
                                dropdownClassName="cf-dark-suggestions"
                                value={addr.state}
                                onChange={val => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], state: val, district: '', area: '' };
                                  setNewCustomerAddresses(next);
                                }}
                                options={Array.from(new Set(locations.map(l => l.state))).map(st => ({ value: st }))}
                                placeholder="Select or type State (e.g. Bihar)"
                              />
                            </label>
                            <label>
                              District *
                              <SuggestInput
                                required
                                dropdownClassName="cf-dark-suggestions"
                                value={addr.district}
                                onChange={val => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], district: val, area: '' };
                                  setNewCustomerAddresses(next);
                                }}
                                options={Array.from(new Set(
                                  locations
                                    .filter(l => !addr.state || l.state.toLowerCase() === addr.state.toLowerCase())
                                    .map(l => l.district)
                                )).map(dt => ({ value: dt }))}
                                placeholder={addr.state ? `Select district in ${addr.state}` : 'Select State first or type'}
                              />
                            </label>
                            <label>
                              Place / Locality *
                              <SuggestInput
                                required
                                dropdownClassName="cf-dark-suggestions"
                                value={addr.area}
                                onChange={val => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], area: val };
                                  setNewCustomerAddresses(next);
                                }}
                                options={Array.from(new Set(
                                  locations
                                    .filter(l =>
                                      (!addr.state || l.state.toLowerCase() === addr.state.toLowerCase()) &&
                                      (!addr.district || l.district.toLowerCase() === addr.district.toLowerCase())
                                    )
                                    .map(l => l.place)
                                )).map(pl => ({ value: pl }))}
                                placeholder={addr.district ? `Places in ${addr.district} (or type new)` : 'Select or type place'}
                              />
                            </label>
                            <label className="wide">
                              Full Street / Shop Address *
                              <input
                                required
                                value={addr.address_line}
                                onChange={e => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], address_line: e.target.value };
                                  setNewCustomerAddresses(next);
                                }}
                                placeholder="Shop / Building, Street, Landmark"
                              />
                            </label>
                            <label>
                              Pincode (Optional)
                              <input
                                value={addr.postal_code || ''}
                                onChange={e => {
                                  const next = [...newCustomerAddresses];
                                  next[idx] = { ...next[idx], postal_code: e.target.value };
                                  setNewCustomerAddresses(next);
                                }}
                                placeholder="Optional"
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="cf-cust-form-actions">
                      <button className="cf-cust-primary-btn" type="submit">
                        <Plus size={15} /> Save Customer
                      </button>
                    </div>
                  </form>
                </section>

                {/* RIGHT: Saved Parties & Customers Explorer */}
                <section className="cf-cust-panel">
                  <div className="cf-cust-panel-head">
                    <div>
                      <h2>Saved Parties &amp; Customers ({filteredCustomers.length})</h2>
                      <p>Search by name, mobile, email, or customer ID. Click a customer to view bookings &amp; balance.</p>
                    </div>
                  </div>

                  <div className="cf-cust-search">
                    <Search size={15} />
                    <input
                      placeholder="Search customer name, mobile, email, or CUS code..."
                      value={customerFilterQuery}
                      onChange={e => setCustomerFilterQuery(e.target.value)}
                    />
                    {customerFilterQuery && (
                      <button
                        type="button"
                        className="cf-cust-clear-btn"
                        onClick={() => setCustomerFilterQuery('')}
                        aria-label="Clear customer search"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {selectedCustomerProfile && (
                    <div className="cf-cust-profile">
                      <div className="cf-cust-profile-head">
                        <div className="cf-cust-profile-title">
                          <h3>{selectedCustomerProfile.name}</h3>
                          <span className="cf-cust-code-pill">{selectedCustomerProfile.customer_code}</span>
                          <span className="cf-cust-type-badge">{selectedCustomerProfile.customer_type}</span>
                        </div>
                        <div className="cf-cust-profile-actions">
                          <button
                            type="button"
                            className="cf-cust-primary-sm"
                            onClick={() => {
                              setSelectedBookingCustomer(selectedCustomerProfile);
                              setCustomerSearch(selectedCustomerProfile.name);
                              setSenderNameInput(selectedCustomerProfile.name);
                              setSenderMobileInput(selectedCustomerProfile.mobile || '');
                              setPage('New Booking');
                            }}
                          >
                            <PackagePlus size={13} /> Book Shipment
                          </button>
                          <button
                            type="button"
                            className="cf-cust-close-btn"
                            onClick={() => setSelectedCustomerProfile(null)}
                            aria-label="Close customer profile"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="cf-cust-meta-row">
                        <span className="cf-cust-meta-item">
                          <Phone size={12} /> {selectedCustomerProfile.mobile || 'No mobile'}
                        </span>
                        <span className="cf-cust-meta-item">
                          <Mail size={12} /> {selectedCustomerProfile.email || 'No email'}
                        </span>
                        <span className="cf-cust-meta-item">
                          <FileText size={12} /> GST: {selectedCustomerProfile.gst_number || 'Unregistered'}
                        </span>
                      </div>

                      <div className="cf-cust-balance-grid">
                        <div className="cf-cust-bal-card">
                          <small>Previous Bookings</small>
                          <b>{customerSummaryData?.total_bookings ?? '—'}</b>
                        </div>
                        <div className="cf-cust-bal-card">
                          <small>Total Billed</small>
                          <b className="text-blue">{customerSummaryData ? money(customerSummaryData.total_billed) : '—'}</b>
                        </div>
                        <div className="cf-cust-bal-card">
                          <small>Outstanding Balance</small>
                          <b className="text-orange">{customerSummaryData ? money(customerSummaryData.outstanding_balance) : '—'}</b>
                        </div>
                      </div>

                      <div className="cf-cust-subbox">
                        <div className="cf-cust-subbox-head">
                          <b>Saved Addresses ({selectedCustomerProfile.addresses?.length || 0})</b>
                          <button type="button" className="cf-cust-link-btn" onClick={() => setAddAddressOpen(!addAddressOpen)}>
                            {addAddressOpen ? 'Close' : '+ Add Address'}
                          </button>
                        </div>
                        {addAddressOpen && (
                          <form className="cf-cust-inline-addr" onSubmit={handleAddCustomerAddress}>
                            <input name="label" placeholder="Label (e.g. Warehouse)" required />
                            <input name="address_line" placeholder="Full address *" required />
                            <input name="area" placeholder="Area *" required />
                            <input name="city" defaultValue="Mumbai" required />
                            <button type="submit" className="cf-cust-primary-sm">Save</button>
                          </form>
                        )}
                        {(selectedCustomerProfile.addresses || []).map((a, i) => (
                          <div className="cf-cust-addr-line" key={i}>
                            <MapPin size={13} />
                            <span><b>{a.label}:</b> {a.address_line}, {a.area}, {a.city}</span>
                          </div>
                        ))}
                      </div>

                      {customerSummaryData?.recent_bookings?.length > 0 && (
                        <div className="cf-cust-subbox">
                          <div className="cf-cust-subbox-head">
                            <b>Recent Bookings &amp; Bills</b>
                          </div>
                          <div>
                            {customerSummaryData.recent_bookings.slice(0, 5).map((bk: any) => (
                              <div className="cf-cust-history-row" key={bk.bill_number}>
                                <span><b>{bk.bill_number}</b> · {bk.receiver_name} ({bk.delivery_area})</span>
                                <span>{money(bk.total_freight)} · <em className={bk.outstanding > 0 ? 'text-orange' : 'text-green'}>{bk.outstanding > 0 ? `Due ${money(bk.outstanding)}` : 'Paid'}</em></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="cf-cust-directory">
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map(c => (
                        <div
                          className={`cf-cust-record ${selectedCustomerProfile?.id === c.id ? 'selected' : ''}`}
                          key={c.id}
                          onClick={() => selectCustomerProfile(c)}
                        >
                          <div className="cf-cust-record-top">
                            <div className="cf-cust-record-identity">
                              <b>{c.name}</b>
                              <span className="cf-cust-code-pill">{c.customer_code}</span>
                            </div>
                            <span className="cf-cust-type-badge">{c.customer_type}</span>
                          </div>
                          <div className="cf-cust-meta-row">
                            <span className="cf-cust-meta-item">
                              <Phone size={12} /> {c.mobile || 'No phone'}
                            </span>
                            {c.email && (
                              <span className="cf-cust-meta-item">
                                <Mail size={12} /> {c.email}
                              </span>
                            )}
                            <span className="cf-cust-meta-item">
                              <FileText size={12} /> GST: {c.gst_number || 'Unregistered'}
                            </span>
                          </div>
                          {c.addresses && c.addresses.length > 0 && (
                            <div className="cf-cust-addr-line">
                              <MapPin size={13} />
                              <span>{c.addresses[0].address_line}, {c.addresses[0].area}, {c.addresses[0].city} {c.addresses.length > 1 ? `(+${c.addresses.length - 1} more)` : ''}</span>
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="cf-cust-empty">
                        No customers found matching "{customerFilterQuery}". Try another search or register a new party on the left.
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Module 3: New Booking - 4 Clear Sections + Bidirectional Calculation + Preview */}
          {page === 'New Booking' && (
            <div className="page-enter cf-booking-page">
              <header className="cf-bk-header">
                <div className="cf-bk-header-left">
                  <span className="cf-bk-eyebrow">Booking Counter &amp; LR Dispatch</span>
                  <h1>Create New Booking &amp; Transport Bill (LR)</h1>
                  <p>Booking customer, sender, receiver, and payer are tracked separately with automatic goods calculation.</p>
                </div>
                {lastCreatedBill && (
                  <div className="cf-bk-last-bill">
                    <span>Last Bill: <b>{lastCreatedBill.bill_number}</b> ({money(lastCreatedBill.total_amount)})</span>
                    <a
                      href={`${API}/bills/${lastCreatedBill.bill_number}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="cf-bk-pdf-link"
                    >
                      <Download size={13} /> Download PDF
                    </a>
                  </div>
                )}
              </header>

              <form onSubmit={handleCreateBooking} className="cf-bk-grid">
                {/* LEFT COLUMN: Booking Customer, Sender & Receiver */}
                <div className="cf-bk-panel">
                  <div className="cf-bk-section">
                    <div className="cf-bk-section-title">
                      <span>1. Booking Customer &amp; Sender Details</span>
                      <span className="accent-tag">Consignor</span>
                    </div>
                    <div className="cf-bk-formgrid">
                      <label className="wide">
                        Booking Customer (Account / Party) *
                        <input
                          autoComplete="off"
                          value={customerSearch}
                          onChange={e => {
                            setCustomerSearch(e.target.value);
                            setSelectedBookingCustomer(null);
                          }}
                          placeholder="Search by customer name, mobile, email, or CUS code..."
                          required={!selectedBookingCustomer}
                        />
                        {Array.isArray(customerSuggestions) && customerSuggestions.length > 0 && !selectedBookingCustomer && (
                          <div className="cf-bk-suggestions">
                            {customerSuggestions.map(c => (
                              <button
                                type="button"
                                key={c.id}
                                onClick={() => {
                                  setSelectedBookingCustomer(c);
                                  setCustomerSearch(c.name);
                                  setCustomerSuggestions([]);
                                  if (!senderNameInput) setSenderNameInput(c.name);
                                  if (!senderMobileInput && c.mobile) setSenderMobileInput(c.mobile);
                                }}
                              >
                                <div>
                                  <b>{c.name}</b>
                                  <small>{c.mobile || 'No mobile'} · {c.addresses?.[0]?.area || ''}, {c.addresses?.[0]?.city || ''}</small>
                                </div>
                                <span className="cf-bk-code-pill">{c.customer_code}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {selectedBookingCustomer && (
                          <div className="cf-bk-selected-party">
                            <CheckCircle2 size={14} />
                            <span>Booking Account: <b>{selectedBookingCustomer.name}</b> ({selectedBookingCustomer.customer_code})</span>
                          </div>
                        )}
                      </label>

                      <label>
                        Sender Name (Consignor) *
                        <input
                          name="sender_name"
                          required
                          value={senderNameInput}
                          onChange={e => setSenderNameInput(toTitleCase(e.target.value))}
                          placeholder="Can differ from booking customer"
                        />
                      </label>
                      <label>
                        Sender Mobile (Optional)
                        <input
                          name="sender_mobile"
                          value={senderMobileInput}
                          onChange={e => setSenderMobileInput(e.target.value)}
                          placeholder="Optional"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="cf-bk-divider" />

                  <div className="cf-bk-section">
                    <div className="cf-bk-section-title">
                      <span>2. Receiver Details</span>
                      <span className="accent-tag">Consignee &amp; Destination</span>
                    </div>
                    <div className="cf-bk-formgrid">
                      {selectedBookingCustomer && selectedBookingCustomer.addresses && selectedBookingCustomer.addresses.length > 0 && (
                        <div className="cf-bk-addr-picker">
                          <div className="cf-bk-addr-toggle">
                            <button
                              type="button"
                              className={`cf-bk-mode-btn ${addressMode === 'saved' ? 'active' : ''}`}
                              onClick={() => {
                                const defAddr = selectedBookingCustomer.addresses.find(a => a.is_default) || selectedBookingCustomer.addresses[0];
                                if (defAddr) applySavedAddress(defAddr, selectedBookingCustomer);
                              }}
                            >
                              <CheckCircle2 size={13} /> Same as Saved Address
                            </button>
                            <button
                              type="button"
                              className={`cf-bk-mode-btn ${addressMode === 'new' ? 'active' : ''}`}
                              onClick={() => {
                                setAddressMode('new');
                                setDeliveryAddressInput('');
                                setDeliveryStateInput('');
                                setDeliveryDistrictInput('');
                                setDeliveryAreaInput('');
                                setDestinationCityInput('');
                              }}
                            >
                              <Plus size={13} /> New Delivery Address
                            </button>
                          </div>
                          {addressMode === 'saved' && (
                            <div className="cf-bk-addr-chips">
                              {selectedBookingCustomer.addresses.map((addr, i) => (
                                <button
                                  type="button"
                                  key={i}
                                  className={`cf-bk-addr-chip ${deliveryAddressInput === addr.address_line ? 'active' : ''}`}
                                  onClick={() => applySavedAddress(addr, selectedBookingCustomer)}
                                >
                                  <MapPin size={12} /> {addr.label}: {addr.area}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <label>
                        Receiver / Shop Name *
                        <input
                          name="receiver_name"
                          required
                          value={receiverNameInput}
                          onChange={e => setReceiverNameInput(toTitleCase(e.target.value))}
                          placeholder="e.g. Pooja Supermarket"
                        />
                      </label>
                      <label>
                        Receiver Mobile (Optional)
                        <input
                          name="receiver_mobile"
                          value={receiverMobileInput}
                          onChange={e => setReceiverMobileInput(e.target.value)}
                          placeholder="Mobile for delivery alert"
                        />
                      </label>
                      <label className="wide">
                        Delivery Address *
                        <input
                          name="delivery_address"
                          required
                          value={deliveryAddressInput}
                          onChange={e => setDeliveryAddressInput(e.target.value)}
                          placeholder="Shop / Building, street"
                        />
                      </label>
                      <label>
                        Delivery State *
                        <SuggestInput
                          required
                          dropdownClassName="cf-dark-suggestions"
                          value={deliveryStateInput}
                          onChange={val => {
                            setDeliveryStateInput(val);
                            setDeliveryDistrictInput('');
                            setDeliveryAreaInput('');
                          }}
                          options={Array.from(new Set(locations.map(l => l.state))).map(st => ({ value: st }))}
                          placeholder="Select or type State (e.g. Bihar)"
                        />
                      </label>
                      <label>
                        Delivery District *
                        <SuggestInput
                          required
                          dropdownClassName="cf-dark-suggestions"
                          value={deliveryDistrictInput}
                          onChange={val => {
                            setDeliveryDistrictInput(val);
                            setDeliveryAreaInput('');
                          }}
                          options={Array.from(new Set(
                            locations
                              .filter(l => !deliveryStateInput || l.state.toLowerCase() === deliveryStateInput.toLowerCase())
                              .map(l => l.district)
                          )).map(dt => ({ value: dt }))}
                          placeholder={deliveryStateInput ? `Districts in ${deliveryStateInput}` : 'Select State first or type'}
                        />
                      </label>
                      <label className="wide">
                        Delivery Place / Locality *
                        <SuggestInput
                          name="delivery_area"
                          required
                          dropdownClassName="cf-dark-suggestions"
                          value={deliveryAreaInput}
                          onChange={val => setDeliveryAreaInput(val)}
                          options={Array.from(new Set(
                            locations
                              .filter(l =>
                                (!deliveryStateInput || l.state.toLowerCase() === deliveryStateInput.toLowerCase()) &&
                                (!deliveryDistrictInput || l.district.toLowerCase() === deliveryDistrictInput.toLowerCase())
                              )
                              .map(l => l.place)
                          )).map(pl => ({ value: pl }))}
                          placeholder={deliveryDistrictInput ? `Places in ${deliveryDistrictInput} (or type new to auto-save)` : 'Select or type place'}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: 3. Goods & Parcels + 4. Freight & Payment */}
                <div className="cf-bk-panel">
                  <div className="cf-bk-section">
                    <div className="cf-bk-section-title">
                      <span>3. Goods &amp; Parcels</span>
                      <span className="accent-tag">Qty × Rate = Amount</span>
                    </div>

                    <div className="cf-bk-goods-wrap">
                      <div className="cf-bk-goods-scroll">
                        <div className="cf-bk-goods-table">
                          <div className="cf-bk-goods-head">
                            <span>Item / Good Name</span>
                            <span>Packing</span>
                            <span className="num">Qty</span>
                            <span className="num">Rate (₹)</span>
                            <span className="num">Amount (₹)</span>
                            <span></span>
                          </div>

                          <div className="cf-bk-goods-rows">
                            {bookingItems.map((item, idx) => (
                              <div className="cf-bk-goods-row" key={idx}>
                                <SuggestInput
                                  required
                                  dropdownClassName="cf-dark-suggestions"
                                  value={item.goods_name}
                                  onChange={val => updateItemRow(idx, 'goods_name', toTitleCase(val))}
                                  onSelect={opt => {
                                    const catalog = Array.isArray(goodsCatalog) ? goodsCatalog : [];
                                    const matched = catalog.find(g => g.item_name && g.item_name.toLowerCase() === opt.value.toLowerCase());
                                    if (matched) {
                                      const updated = [...bookingItems];
                                      const q = updated[idx].quantity || 1;
                                      const r = Number(matched.default_rate) || 0;
                                      updated[idx] = {
                                        ...updated[idx],
                                        goods_name: matched.item_name,
                                        package_type: matched.package_type,
                                        item_rate: r,
                                        total_amount: r > 0 ? Math.round(q * r * 100) / 100 : updated[idx].total_amount
                                      };
                                      setBookingItems(updated);
                                    }
                                  }}
                                  options={(Array.isArray(goodsCatalog) ? goodsCatalog : []).map(g => ({
                                    value: g.item_name,
                                    meta: `${g.package_type} · ₹${g.default_rate}`
                                  }))}
                                  placeholder="Type good or select..."
                                />

                                <SuggestInput
                                  required
                                  dropdownClassName="cf-dark-suggestions"
                                  value={item.package_type}
                                  onChange={val => updateItemRow(idx, 'package_type', toTitleCase(val))}
                                  options={Array.from(
                                    new Set([
                                      ...savedPackings,
                                      ...(Array.isArray(goodsCatalog) ? goodsCatalog.map(g => g.package_type).filter(Boolean) : [])
                                    ])
                                  ).map(p => ({ value: p }))}
                                  placeholder="Type or select..."
                                />

                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={item.quantity}
                                  onChange={e => updateItemRow(idx, 'quantity', e.target.value)}
                                  className="num"
                                  required
                                />

                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.item_rate}
                                  onChange={e => updateItemRow(idx, 'item_rate', e.target.value)}
                                  className="num"
                                  placeholder="Rate"
                                />

                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.total_amount}
                                  onChange={e => updateItemRow(idx, 'total_amount', e.target.value)}
                                  className="num"
                                  required
                                />

                                <button
                                  type="button"
                                  className="cf-bk-row-del"
                                  onClick={() => removeItemRow(idx)}
                                  title="Remove Goods Item"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="cf-bk-goods-footer">
                        <button type="button" className="cf-bk-add-row-btn" onClick={addItemRow}>
                          <Plus size={13} /> Add Another Good
                        </button>
                        <span className="cf-bk-subtotal">
                          <b>{totalPackagesCount}</b> Pkgs | Subtotal: <b>{money(itemsSubtotal)}</b>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="cf-bk-divider" />

                  <div className="cf-bk-section">
                    <div className="cf-bk-section-title">
                      <span>4. Freight &amp; Payment Details</span>
                      <span className="accent-tag">Charges &amp; Settlement</span>
                    </div>

                    <div className="cf-bk-formgrid cols-3">
                      <label>
                        Weight in KG (Optional)
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={optionalWeight}
                          onChange={e => setOptionalWeight(e.target.value)}
                          placeholder="Optional"
                        />
                      </label>

                      <label>
                        Labour / Hamali (₹)
                        <input
                          type="number"
                          min="0"
                          value={loadingCharge}
                          onChange={e => setLoadingCharge(Number(e.target.value) || 0)}
                        />
                      </label>

                      <label>
                        Door Delivery Fee (₹)
                        <input
                          type="number"
                          min="0"
                          value={deliveryFee}
                          onChange={e => setDeliveryFee(Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>

                    <div className="cf-bk-formgrid">
                      <label>
                        Payment Terms *
                        <select
                          name="payment_terms"
                          value={paymentTermsInput}
                          onChange={e => {
                            setPaymentTermsInput(e.target.value);
                            if (e.target.value === 'Paid') setPayerMode('Sender');
                            else if (e.target.value === 'To Pay') setPayerMode('Receiver');
                            else setPayerMode('Booking Customer');
                          }}
                        >
                          <option value="To Pay">To Pay (Pay on Delivery)</option>
                          <option value="Paid">Paid (Paid at Booking)</option>
                          <option value="Corporate Account">Monthly Account (TBB)</option>
                        </select>
                      </label>

                      <label>
                        Who Will Pay? (Payer) *
                        <select value={payerMode} onChange={e => setPayerMode(e.target.value as any)}>
                          <option value="Receiver">Receiver ({receiverNameInput || 'Consignee'})</option>
                          <option value="Sender">Sender ({senderNameInput || 'Consignor'})</option>
                          <option value="Booking Customer">Booking Customer ({selectedBookingCustomer?.name || 'Party'})</option>
                          <option value="Custom">Other / Custom Payer</option>
                        </select>
                      </label>

                      {payerMode === 'Custom' && (
                        <label className="wide">
                          Custom Payer Name *
                          <input
                            value={customPayerName}
                            onChange={e => setCustomPayerName(e.target.value)}
                            placeholder="Enter payer name"
                            required
                          />
                        </label>
                      )}
                    </div>

                    <div className="cf-bk-total-bar">
                      <div className="cf-bk-total-top">
                        <span>Grand Total Bill Amount</span>
                        <strong>{money(grandTotalAmount)}</strong>
                      </div>
                      <small>{money(itemsSubtotal)} goods + {money(loadingCharge)} labour + {money(deliveryFee)} delivery · Payer: <b>{resolvedPayerName}</b></small>
                    </div>

                    <div className="cf-bk-actions">
                      <button
                        type="button"
                        className="cf-bk-btn-secondary"
                        onClick={() => setBookingPreviewOpen(true)}
                      >
                        <Eye size={15} /> Preview Bill
                      </button>
                      <button
                        className="cf-bk-btn-primary"
                        type="submit"
                        disabled={!selectedBookingCustomer || bookingSaving}
                      >
                        <PackagePlus size={15} /> {bookingSaving ? 'Saving...' : 'Save Booking'}
                      </button>
                      <button
                        type="button"
                        className="cf-bk-btn-print"
                        disabled={!selectedBookingCustomer || bookingSaving}
                        onClick={() => submitBookingAction('print')}
                      >
                        <FileText size={15} /> {bookingSaving ? 'Generating PDF...' : 'Save & Print Bill'}
                      </button>
                    </div>
                    {!selectedBookingCustomer && (
                      <small className="cf-bk-warn-hint">Please search &amp; select a Booking Customer in step 1</small>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Module 4: Bill Register */}
          {page === 'Bill Register' && (
            <div className="page-enter cf-register-page">
              <header className="cf-reg-header">
                <div className="cf-reg-header-left">
                  <span className="cf-reg-eyebrow">Financial Records &amp; Billing Ledger</span>
                  <h1>Bill Register &amp; Transport Records</h1>
                  <p>Search by bill number, customer, receiver, mobile number, area, or date range.</p>
                </div>
                {canEditBookings && (
                  <button type="button" className="cf-reg-new-btn" onClick={() => navigateTo('New Booking')}>
                    <Plus size={14} /> New Booking
                  </button>
                )}
              </header>

              {/* Compact Summary Strip (Derived from existing filtered bill records) */}
              <section className="cf-reg-summary" aria-label="Bill register summary">
                <div className="cf-reg-metric">
                  <span className="cf-reg-metric-label">Total Bills</span>
                  <strong className="cf-reg-metric-val">{filteredBills.length}</strong>
                  <small className="cf-reg-metric-sub">of {bills.length} total records</small>
                </div>
                <div className="cf-reg-metric">
                  <span className="cf-reg-metric-label">Total Freight Amount</span>
                  <strong className="cf-reg-metric-val text-blue">{money(registerStats.totalFreight)}</strong>
                  <small className="cf-reg-metric-sub">Matching current view</small>
                </div>
                <div className="cf-reg-metric">
                  <span className="cf-reg-metric-label">Paid Bills</span>
                  <strong className="cf-reg-metric-val text-green">{registerStats.paidCount}</strong>
                  <small className="cf-reg-metric-sub">Fully settled receipts</small>
                </div>
                <div className="cf-reg-metric">
                  <span className="cf-reg-metric-label">Pending Bills</span>
                  <strong className="cf-reg-metric-val text-orange">{registerStats.pendingCount}</strong>
                  <small className="cf-reg-metric-sub">Unpaid &amp; partially paid</small>
                </div>
              </section>

              <section className="cf-reg-panel">
                {/* Search & Filters Toolbar */}
                <div className="cf-reg-toolbar">
                  <div className="cf-reg-search">
                    <Search size={14} />
                    <input
                      placeholder="Bill no, customer, receiver, mobile, area..."
                      value={query}
                      onChange={e => setQuery(e.target.value)}
                    />
                    {query && (
                      <button type="button" className="cf-reg-clear-x" onClick={() => setQuery('')} aria-label="Clear search">×</button>
                    )}
                  </div>

                  <div className="cf-reg-filter-group">
                    <span className="cf-reg-filter-label">From:</span>
                    <input type="date" className="cf-reg-date-input" value={billDateFrom} onChange={e => setBillDateFrom(e.target.value)} />
                    <span className="cf-reg-filter-label">To:</span>
                    <input type="date" className="cf-reg-date-input" value={billDateTo} onChange={e => setBillDateTo(e.target.value)} />
                    {(billDateFrom || billDateTo) && (
                      <button type="button" className="cf-reg-clear-x" onClick={() => { setBillDateFrom(''); setBillDateTo(''); }} title="Clear dates">×</button>
                    )}
                  </div>

                  <div className="cf-reg-filter-group">
                    <span className="cf-reg-filter-label">Delivery:</span>
                    {['ALL', 'In Warehouse', 'Dispatched', 'Delivered'].map(st => (
                      <button
                        type="button"
                        key={st}
                        className={`cf-reg-pill ${deliveryFilter === st ? 'active' : ''}`}
                        onClick={() => setDeliveryFilter(st)}
                      >
                        {st === 'In Warehouse' ? 'In Godown' : st === 'ALL' ? 'All' : st}
                      </button>
                    ))}
                  </div>

                  <div className="cf-reg-filter-group">
                    <span className="cf-reg-filter-label">Payment:</span>
                    {['ALL', 'Unpaid', 'Partially Paid', 'Fully Paid'].map(st => (
                      <button
                        type="button"
                        key={st}
                        className={`cf-reg-pill ${paymentFilter === st ? 'active' : ''}`}
                        onClick={() => setPaymentFilter(st)}
                      >
                        {st === 'Unpaid' ? 'Unpaid' : st === 'Partially Paid' ? 'Partial' : st === 'Fully Paid' ? 'Paid' : 'All'}
                      </button>
                    ))}
                  </div>

                  {(query || billDateFrom || billDateTo || deliveryFilter !== 'ALL' || paymentFilter !== 'ALL') && (
                    <button
                      type="button"
                      className="cf-reg-reset-btn"
                      onClick={() => {
                        setQuery('');
                        setBillDateFrom('');
                        setBillDateTo('');
                        setDeliveryFilter('ALL');
                        setPaymentFilter('ALL');
                      }}
                    >
                      <X size={13} /> Reset
                    </button>
                  )}
                </div>

                <BillTable
                  bills={paginatedBills}
                  selectedBillId={selectedBill?.id ?? null}
                  onView={openBillDetail}
                  onPay={setPaymentModalBill}
                  onReconcile={setPodModalBill}
                />

                {/* Pagination Controls */}
                <div className="cf-reg-pagination">
                  <span>
                    Showing {filteredBills.length === 0 ? 0 : (registerPage - 1) * registerPageSize + 1}–{Math.min(registerPage * registerPageSize, filteredBills.length)} of {filteredBills.length} bills
                  </span>
                  <div className="cf-reg-page-controls">
                    <label>
                      Rows:{' '}
                      <select
                        value={registerPageSize}
                        onChange={e => setRegisterPageSize(Number(e.target.value))}
                        aria-label="Rows per page"
                      >
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                        <option value={500}>500</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="cf-reg-page-btn"
                      disabled={registerPage <= 1}
                      onClick={() => setRegisterPage(p => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={14} /> Prev
                    </button>
                    <span>Page {registerPage} / {registerTotalPages}</span>
                    <button
                      type="button"
                      className="cf-reg-page-btn"
                      disabled={registerPage >= registerTotalPages}
                      onClick={() => setRegisterPage(p => Math.min(registerTotalPages, p + 1))}
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Module 5: Warehouse / Godown */}
          {page === 'Warehouse' && (
            <div className="warehouse-workspace page-enter">
              <div className="warehouse-summary-grid compact-grid">
                <div className="wh-card">
                  <span>Parcels in Godown</span>
                  <strong>{warehouseData?.summary?.total_packages || 0} Pieces</strong>
                  <small>{warehouseData?.summary?.total_bills_in_warehouse || 0} bills dispatch-ready</small>
                </div>
                <div className="wh-card">
                  <span>Delivery Areas Ready</span>
                  <strong>{warehouseData?.summary?.distinct_areas || 0} Localities</strong>
                  <small>Click any area below to sort & filter</small>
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
                      <h2>Parcels in Godown — Dispatch-Ready ({warehouseAreaFilter === 'ALL' ? (warehouseData?.inventory || []).length : (warehouseData?.inventory || []).filter((i: any) => i.delivery_area === warehouseAreaFilter).length})</h2>
                      <p>Sort by area, select multiple bills, print a Loading List, or dispatch to a vehicle.</p>
                    </div>
                    <div className="row-actions">
                      <select
                        className="area-filter-select"
                        value={warehouseAreaFilter}
                        onChange={e => setWarehouseAreaFilter(e.target.value)}
                      >
                        <option value="ALL">All Areas</option>
                        {(warehouseData?.areas_summary || []).map((a: any) => (
                          <option key={a.area} value={a.area}>{a.area} ({a.bills_count})</option>
                        ))}
                      </select>
                      {runsheetSelectedBills.length > 0 && (
                        <>
                          <button className="secondary" onClick={() => setLoadingListOpen(true)}>
                            <FileText size={14}/> Loading List ({runsheetSelectedBills.length})
                          </button>
                          <button className="primary-sm" onClick={() => setCreateRunsheetOpen(true)}>
                            <Truck size={14}/> Dispatch ({runsheetSelectedBills.length})
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="tablewrap scrollable-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>
                            <input
                              type="checkbox"
                              checked={(() => {
                                const list = (warehouseData?.inventory || []).filter((i: any) => warehouseAreaFilter === 'ALL' || i.delivery_area === warehouseAreaFilter);
                                return list.length > 0 && list.every((i: any) => runsheetSelectedBills.includes(i.bill_id));
                              })()}
                              onChange={e => {
                                const list = (warehouseData?.inventory || []).filter((i: any) => warehouseAreaFilter === 'ALL' || i.delivery_area === warehouseAreaFilter);
                                if (e.target.checked) {
                                  const ids = Array.from(new Set([...runsheetSelectedBills, ...list.map((i: any) => i.bill_id)]));
                                  setRunsheetSelectedBills(ids);
                                } else {
                                  const visibleIds = new Set(list.map((i: any) => i.bill_id));
                                  setRunsheetSelectedBills(runsheetSelectedBills.filter(id => !visibleIds.has(id)));
                                }
                              }}
                            />
                          </th>
                          <th>Bill No</th>
                          <th>Receiver</th>
                          <th>Area</th>
                          <th>Goods</th>
                          <th>Pieces</th>
                          <th>Status</th>
                          <th>Payment</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const list = (warehouseData?.inventory || []).filter((i: any) => warehouseAreaFilter === 'ALL' || i.delivery_area === warehouseAreaFilter);
                          return list.length > 0 ? (
                            list.map((item: any) => (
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
                                <td><span className="area-tag">{item.delivery_area}</span></td>
                                <td>{item.goods_description}</td>
                                <td>{item.quantity}</td>
                                <td><span className="pill paid">Dispatch-Ready</span></td>
                                <td><span className="badge-terms">{item.payment_terms}</span></td>
                                <td><b>{money(item.total_freight)}</b></td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={9} className="empty">
                                No shipments waiting in this area.
                              </td>
                            </tr>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head compact-head">
                    <div>
                      <h2>Area-Wise Sorting</h2>
                      <p>Click an area to filter & select bills</p>
                    </div>
                  </div>
                  <div className="area-list scrollable-list">
                    <div
                      className={`area-row clickable ${warehouseAreaFilter === 'ALL' ? 'active-area' : ''}`}
                      onClick={() => setWarehouseAreaFilter('ALL')}
                    >
                      <div>
                        <b>All Delivery Areas</b>
                        <small>{warehouseData?.summary?.total_bills_in_warehouse || 0} bills total</small>
                      </div>
                      <span className="pkg-chip">{warehouseData?.summary?.total_packages || 0} pcs</span>
                    </div>
                    {(warehouseData?.areas_summary || []).map((a: any) => (
                      <div
                        className={`area-row clickable ${warehouseAreaFilter === a.area ? 'active-area' : ''}`}
                        key={a.area}
                        onClick={() => setWarehouseAreaFilter(a.area)}
                      >
                        <div>
                          <b>{a.area}</b>
                          <small>{a.bills_count} bills</small>
                        </div>
                        <span className="pkg-chip">{a.packages} pcs</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Module 6: Dispatch Trips */}
          {page === 'Dispatch' && (
            <section className="panel table-card-panel page-enter">
              <div className="panel-head compact-head">
                <div>
                  <h2>Vehicle Delivery Trips & Challans</h2>
                  <p>View exact bills handed to each driver and print official Dispatch Challan PDFs.</p>
                </div>
                {canEditBookings && (
                  <button className="primary-sm" onClick={() => navigateTo('Warehouse')}>
                    <Truck size={14}/> Create Trip from Godown
                  </button>
                )}
              </div>

              <div className="tablewrap scrollable-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Trip Challan No</th>
                      <th>Date</th>
                      <th>Vehicle Number</th>
                      <th>Driver Name</th>
                      <th>Delivery Area</th>
                      <th>Bills Handed Over</th>
                      <th>Total Value</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Array.isArray(runsheets) && runsheets.length > 0) ? (
                      runsheets.map(r => (
                        <React.Fragment key={r.id}>
                          <tr>
                            <td className="billno">{r.runsheet_number}</td>
                            <td>{r.date}</td>
                            <td><b>{r.vehicle_number}</b></td>
                            <td>{r.driver_name} ({r.driver_mobile})</td>
                            <td>{r.route_area}</td>
                            <td>
                              <button
                                className="link-btn"
                                onClick={() => setExpandedRunsheetId(expandedRunsheetId === r.id ? null : r.id)}
                              >
                                {r.total_bills} bills {expandedRunsheetId === r.id ? '▲' : '▼'}
                              </button>
                            </td>
                            <td>{money(r.total_freight)}</td>
                            <td>
                              <span className={`pill ${r.status === 'Completed' ? 'paid' : 'partial'}`}>
                                {r.status === 'Dispatched' ? 'On Road' : r.status}
                              </span>
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  className="action-icon-btn"
                                  onClick={() => setExpandedRunsheetId(expandedRunsheetId === r.id ? null : r.id)}
                                  title="View Handed Bills"
                                >
                                  <Eye size={13}/>
                                </button>
                                <a
                                  href={`${API}/dispatch/runsheets/${r.id}/pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="action-btn-pdf"
                                  title="Print Delivery Challan"
                                >
                                  <Download size={13}/> Challan PDF
                                </a>
                              </div>
                            </td>
                          </tr>
                          {expandedRunsheetId === r.id && (
                            <tr className="expanded-dispatch-row">
                              <td colSpan={9}>
                                <div className="handed-bills-box">
                                  <b>Exact Bills Handed to Driver ({r.driver_name} · {r.vehicle_number}):</b>
                                  <div className="handed-bills-grid">
                                    {(r.items || []).map(it => (
                                      <div className="handed-bill-chip" key={it.id}>
                                        <span className="billno">{it.bill_number}</span>
                                        <span>{it.receiver} ({it.delivery_area})</span>
                                        <b>{money(it.freight)}</b>
                                        <span className={`pill ${it.pod_collected ? 'paid' : 'unpaid'}`}>
                                          {it.delivery_status}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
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

          {/* Module 7: Bill Returns & Reconciliation (Actual Business Rule: Driver brings ALL bills back to office) */}
          {page === 'Bill Returns' && (
            <div className="page-enter">
              <div className="returns-rule-banner">
                <ClipboardCheck size={18} className="text-blue"/>
                <div>
                  <b>Office Bill Return & Reconciliation Rule:</b> Drivers must return <b>ALL</b> physical bills to the office after each trip — including delivered, unpaid (To-Pay / TBB), and undelivered bills.
                </div>
              </div>

              {/* Dispatch-level Summary Cards */}
              <section className="panel mt-3">
                <div className="panel-head compact-head">
                  <div>
                    <h2>Dispatch-Wise Bill Return Summary</h2>
                    <p>Click any dispatch to filter its bills below and reconcile returned physical copies.</p>
                  </div>
                  {returnsDispatchFilter !== 'ALL' && (
                    <button className="secondary" onClick={() => setReturnsDispatchFilter('ALL')}>Show All Dispatches</button>
                  )}
                </div>

                <div className="tablewrap scrollable-table-wrap compact-height">
                  <table>
                    <thead>
                      <tr>
                        <th>Dispatch Number</th>
                        <th>Date</th>
                        <th>Driver & Vehicle</th>
                        <th>Route Area</th>
                        <th>Total Handed Over</th>
                        <th>Bills Returned</th>
                        <th>Bills Still Pending</th>
                        <th>Trip Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(Array.isArray(dispatchReturns) && dispatchReturns.length > 0) ? (
                        dispatchReturns.map(dr => (
                          <tr
                            key={dr.runsheet_id}
                            className={`clickable-row ${returnsDispatchFilter === dr.runsheet_number ? 'selected-row' : ''}`}
                            onClick={() => setReturnsDispatchFilter(returnsDispatchFilter === dr.runsheet_number ? 'ALL' : dr.runsheet_number)}
                          >
                            <td className="billno">{dr.runsheet_number}</td>
                            <td>{dr.date}</td>
                            <td><b>{dr.driver_name}</b> <small>({dr.vehicle_number})</small></td>
                            <td>{dr.route_area}</td>
                            <td><b>{dr.total_bills}</b></td>
                            <td><span className="pill paid">{dr.bills_returned} Returned</span></td>
                            <td>
                              <span className={`pill ${dr.bills_pending > 0 ? 'unpaid' : 'paid'}`}>
                                {dr.bills_pending} Pending
                              </span>
                            </td>
                            <td>
                              <span className={`pill ${dr.status === 'Completed' ? 'paid' : 'partial'}`}>
                                {dr.status === 'Completed' ? 'All Returned' : 'Pending Return'}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={8} className="empty">No dispatches recorded yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Individual Bills Return & Reconciliation Table */}
              <section className="panel mt-3 table-card-panel">
                <div className="panel-head compact-head">
                  <div>
                    <h2>Bill Returns & Reconciliation {returnsDispatchFilter !== 'ALL' ? `— ${returnsDispatchFilter}` : ''}</h2>
                    <p>Record physical bill return, delivery outcome, and any cash collected by the driver.</p>
                  </div>
                </div>

                <div className="tablewrap scrollable-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Dispatch No</th>
                        <th>Driver</th>
                        <th>Bill Number</th>
                        <th>Receiver</th>
                        <th>Delivery Outcome</th>
                        <th>Physical Return</th>
                        <th>Payment Status</th>
                        <th>Due Balance</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const allItems = (Array.isArray(dispatchReturns) ? dispatchReturns : [])
                          .filter(dr => returnsDispatchFilter === 'ALL' || dr.runsheet_number === returnsDispatchFilter)
                          .flatMap(dr => dr.items.map(it => ({ ...it, runsheet_number: dr.runsheet_number, driver_name: dr.driver_name })));

                        return allItems.length > 0 ? (
                          allItems.map((it: any) => (
                            <tr key={`${it.runsheet_number}-${it.bill_id}`}>
                              <td className="billno">{it.runsheet_number}</td>
                              <td>{it.driver_name}</td>
                              <td className="billno">{it.bill_number}</td>
                              <td><b>{it.receiver}</b> <small className="sub-sender">{it.delivery_area}</small></td>
                              <td>
                                <span className={`pill-status ${it.delivery_status.toLowerCase().replace(/\s+/g, '-')}`}>
                                  {it.delivery_status === 'In Warehouse' ? 'Returned to Godown' : it.delivery_status}
                                </span>
                              </td>
                              <td>
                                <span className={`pill ${it.physical_returned ? 'paid' : 'unpaid'}`}>
                                  {it.physical_returned ? 'Returned to Office' : 'Pending with Driver'}
                                </span>
                              </td>
                              <td>
                                <span className={`pill ${it.payment_status === 'Fully Paid' ? 'paid' : it.payment_status === 'Partially Paid' ? 'partial' : 'unpaid'}`}>
                                  {it.payment_status}
                                </span>
                              </td>
                              <td className={it.outstanding > 0 ? 'text-orange font-bold' : 'text-green'}>
                                {money(it.outstanding)}
                              </td>
                              <td>
                                {canReconcileReturns ? (
                                  <button
                                    className={it.physical_returned ? 'secondary' : 'primary-sm'}
                                    onClick={() => setPodModalBill({
                                      id: it.bill_id,
                                      bill_id: it.bill_id,
                                      bill_number: it.bill_number,
                                      receiver: it.receiver,
                                      outstanding: it.outstanding,
                                      payment_terms: it.payment_terms,
                                      delivery_status: it.delivery_status,
                                      driver_name: it.driver_name,
                                      runsheet_number: it.runsheet_number
                                    })}
                                  >
                                    <ClipboardCheck size={14}/> {it.physical_returned ? 'Update' : 'Reconcile Return'}
                                  </button>
                                ) : (
                                  <span className="text-muted">View Only</span>
                                )}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={9} className="empty">No dispatched bills awaiting reconciliation.</td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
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
                onView={openBillDetail} 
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
                              ) : canCollectCash ? (
                                <button className="verify-cash-btn" onClick={() => handleVerifyCash(p.id)}>
                                  <ShieldCheck size={13}/> Count & Accept Cash
                                </button>
                              ) : (
                                <span className="pill partial">Awaiting Cashier</span>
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
            <div className="page-enter cf-reports-page">
              <header className="cf-rep-header">
                <div className="cf-rep-header-left">
                  <span className="cf-rep-eyebrow">Analytics &amp; Business Intelligence</span>
                  <h1>Transport Analytics &amp; Reports</h1>
                  <p>Live financial recovery, shipment pipeline, aging receivables, and route performance.</p>
                </div>
              </header>

              {/* A. Top 4 KPIs */}
              {(() => {
                const recoveryPct = summary && Number(summary.total_freight) > 0
                  ? Math.round((Number(summary.collected) / Number(summary.total_freight)) * 100)
                  : 0;
                const deliveryPct = insights?.delivery_pipeline?.total
                  ? Math.round((insights.delivery_pipeline.delivered / insights.delivery_pipeline.total) * 100)
                  : 0;
                return (
                  <section className="cf-rep-kpi-grid" aria-label="Analytics summary KPIs">
                    <div className="cf-rep-kpi">
                      <div className="cf-rep-kpi-top">
                        <span>Recovery Rate</span>
                        <div className="cf-rep-kpi-icon green"><TrendingUp size={15} /></div>
                      </div>
                      <strong>{recoveryPct}%</strong>
                      <div className="cf-rep-mini-track">
                        <div className="cf-rep-mini-fill green" style={{ width: `${Math.min(100, recoveryPct)}%` }} />
                      </div>
                      <small>{money(summary?.collected || 0)} collected of {money(summary?.total_freight || 0)}</small>
                    </div>

                    <div className="cf-rep-kpi">
                      <div className="cf-rep-kpi-top">
                        <span>Avg Bill Value</span>
                        <div className="cf-rep-kpi-icon blue"><ReceiptText size={15} /></div>
                      </div>
                      <strong>
                        {summary && summary.bills > 0
                          ? money(Number(summary.total_freight) / summary.bills)
                          : '₹0'}
                      </strong>
                      <small>Across {summary?.bills || 0} transport bills</small>
                    </div>

                    <div className="cf-rep-kpi">
                      <div className="cf-rep-kpi-top">
                        <span>Delivery Completion</span>
                        <div className="cf-rep-kpi-icon neutral"><Truck size={15} /></div>
                      </div>
                      <strong>{deliveryPct}%</strong>
                      <div className="cf-rep-mini-track">
                        <div className="cf-rep-mini-fill blue" style={{ width: `${Math.min(100, deliveryPct)}%` }} />
                      </div>
                      <small>{insights?.delivery_pipeline?.delivered || 0} delivered · {insights?.delivery_pipeline?.dispatched || 0} on road</small>
                    </div>

                    <div className="cf-rep-kpi">
                      <div className="cf-rep-kpi-top">
                        <span>Total Pending Aging</span>
                        <div className="cf-rep-kpi-icon orange"><Clock size={15} /></div>
                      </div>
                      <strong>{money(agingData?.total ?? summary?.outstanding ?? 0)}</strong>
                      <small>30+ days overdue: {money(agingData?.days_30_plus || 0)}</small>
                    </div>
                  </section>
                );
              })()}

              {/* B. Business Insights & Practical Tips */}
              <section className="cf-rep-insights">
                <div className="cf-rep-insights-head">
                  <div className="cf-rep-insights-badge"><Lightbulb size={16} /></div>
                  <div>
                    <h2>Business Insights &amp; Practical Tips</h2>
                    <p>Automated takeaways computed from your live bookings, dispatches, and collections.</p>
                  </div>
                </div>
                <div className="cf-rep-insights-grid">
                  {(insights?.key_insights || [
                    'Money Recovery Rate: Strong collections recorded this week.',
                    'Pending Collections: Keep following up on To-Pay bills.',
                    'Settlement: Ensure all driver cash is verified before evening closing.'
                  ]).map((tip, i) => {
                    const isWarn = /overdue|pending|unpaid|baaki|due|alert|warning/i.test(tip);
                    return (
                      <div className={`cf-rep-insight-item ${isWarn ? 'warn' : 'info'}`} key={i}>
                        {isWarn ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                        <span>{tip}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Main Analytics Row: 7-Day Billed vs Collected Trend + Shipment Pipeline */}
              <div className="cf-rep-row-main">
                {/* C. 7-Day Billed vs Collected Dual-Line & Area Chart */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>7-Day Billed vs Collected Trend</h2>
                      <p>Daily booked freight compared against payments received</p>
                    </div>
                    <div className="cf-rep-legend-inline">
                      <span className="cf-rep-legend-item"><span className="cf-rep-dot orange" /> Total Billed</span>
                      <span className="cf-rep-legend-item"><span className="cf-rep-dot green" /> Cash Collected</span>
                    </div>
                  </div>
                  {(() => {
                    const rows = insights?.daily_revenue || [];
                    if (rows.length === 0) {
                      return <div className="empty">No 7-day trend data available yet.</div>;
                    }
                    const W = 560;
                    const H = 205;
                    const padL = 52;
                    const padR = 16;
                    const padT = 16;
                    const padB = 28;
                    const plotW = W - padL - padR;
                    const plotH = H - padT - padB;
                    const maxVal = Math.max(...rows.map(r => Math.max(Number(r.billed) || 0, Number(r.collected) || 0)), 1000);
                    const xAt = (idx: number) => rows.length === 1 ? padL + plotW / 2 : padL + (idx / (rows.length - 1)) * plotW;
                    const yAt = (val: number) => padT + plotH - (Math.max(0, val) / maxVal) * plotH;

                    const billedPts = rows.map((r, i) => `${xAt(i)},${yAt(Number(r.billed) || 0)}`).join(' ');
                    const colPts = rows.map((r, i) => `${xAt(i)},${yAt(Number(r.collected) || 0)}`).join(' ');
                    const billedArea = `${padL},${padT + plotH} ${billedPts} ${xAt(rows.length - 1)},${padT + plotH}`;
                    const colArea = `${padL},${padT + plotH} ${colPts} ${xAt(rows.length - 1)},${padT + plotH}`;

                    const fmtAxis = (v: number) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${Math.round(v)}`;
                    const hovered = hoveredTrendIdx !== null ? rows[hoveredTrendIdx] : null;

                    return (
                      <div className="cf-rep-trend-wrap" onMouseLeave={() => setHoveredTrendIdx(null)}>
                        {hovered && (
                          <div className="cf-rep-tooltip">
                            <b>{hovered.day}</b>
                            <span><span className="cf-rep-dot orange" /> Billed: <b>{money(hovered.billed)}</b></span>
                            <span><span className="cf-rep-dot green" /> Collected: <b>{money(hovered.collected)}</b></span>
                          </div>
                        )}
                        <svg viewBox={`0 0 ${W} ${H}`} className="cf-rep-trend-svg" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="cfTrendBilledGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--cf-brand-orange)" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="var(--cf-brand-orange)" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id="cfTrendColGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--cf-success)" stopOpacity="0.2" />
                              <stop offset="100%" stopColor="var(--cf-success)" stopOpacity="0" />
                            </linearGradient>
                          </defs>

                          {[0, 0.5, 1].map((t, gi) => {
                            const y = padT + plotH * (1 - t);
                            return (
                              <g key={gi}>
                                <line x1={padL} y1={y} x2={W - padR} y2={y} className="cf-rep-grid-line" />
                                <text x={padL - 8} y={y + 3.5} textAnchor="end" className="cf-rep-axis-text">
                                  {fmtAxis(maxVal * t)}
                                </text>
                              </g>
                            );
                          })}

                          <polygon points={billedArea} fill="url(#cfTrendBilledGrad)" />
                          <polygon points={colArea} fill="url(#cfTrendColGrad)" />

                          <polyline fill="none" stroke="var(--cf-brand-orange)" strokeWidth="2.25" strokeLinejoin="round" points={billedPts} />
                          <polyline fill="none" stroke="var(--cf-success)" strokeWidth="2.25" strokeLinejoin="round" points={colPts} />

                          {rows.map((r, i) => {
                            const x = xAt(i);
                            const yB = yAt(Number(r.billed) || 0);
                            const yC = yAt(Number(r.collected) || 0);
                            const active = hoveredTrendIdx === i;
                            return (
                              <g key={i} onMouseEnter={() => setHoveredTrendIdx(i)} style={{ cursor: 'pointer' }}>
                                <rect x={x - 18} y={padT} width={36} height={plotH} fill="transparent" />
                                {active && <line x1={x} y1={padT} x2={x} y2={padT + plotH} className="cf-rep-grid-line" strokeDasharray="3 3" />}
                                <circle cx={x} cy={yB} r={active ? 4.5 : 3} fill="var(--cf-brand-orange)" stroke="var(--cf-surface-primary)" strokeWidth="1.5" />
                                <circle cx={x} cy={yC} r={active ? 4.5 : 3} fill="var(--cf-success)" stroke="var(--cf-surface-primary)" strokeWidth="1.5" />
                                <text x={x} y={H - 6} textAnchor="middle" className="cf-rep-axis-text">{r.day}</text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    );
                  })()}
                </section>

                {/* D. Shipment & Bill Return Pipeline Doughnut */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>Shipment &amp; Bill Return Pipeline</h2>
                      <p>Live distribution across Godown, On Road, and Delivered</p>
                    </div>
                  </div>
                  {(() => {
                    const dp = insights?.delivery_pipeline || { total: 0, in_warehouse: 0, dispatched: 0, delivered: 0, returned_physical: 0, with_driver: 0 };
                    const tot = Math.max(dp.total, 1);
                    const pWh = (dp.in_warehouse / tot) * 100;
                    const pRoad = (dp.dispatched / tot) * 100;
                    const pDel = (dp.delivered / tot) * 100;
                    const r = 46;
                    const c = 2 * Math.PI * r;
                    const lenDel = (pDel / 100) * c;
                    const lenRoad = (pRoad / 100) * c;
                    const lenWh = (pWh / 100) * c;
                    return (
                      <>
                        <div className="cf-rep-donut-layout">
                          <svg width="136" height="136" viewBox="0 0 120 120" className="cf-rep-donut-svg">
                            <circle cx="60" cy="60" r={r} fill="none" className="cf-rep-donut-track" strokeWidth="13" />
                            <circle
                              cx="60" cy="60" r={r} fill="none" stroke="var(--cf-success)" strokeWidth="13"
                              strokeDasharray={`${lenDel} ${c}`} strokeDashoffset="0"
                              transform="rotate(-90 60 60)"
                            />
                            <circle
                              cx="60" cy="60" r={r} fill="none" stroke="var(--cf-warning)" strokeWidth="13"
                              strokeDasharray={`${lenRoad} ${c}`} strokeDashoffset={-lenDel}
                              transform="rotate(-90 60 60)"
                            />
                            <circle
                              cx="60" cy="60" r={r} fill="none" stroke="var(--cf-brand-blue)" strokeWidth="13"
                              strokeDasharray={`${lenWh} ${c}`} strokeDashoffset={-(lenDel + lenRoad)}
                              transform="rotate(-90 60 60)"
                            />
                            <text x="60" y="57" textAnchor="middle" className="cf-rep-donut-num">{dp.total}</text>
                            <text x="60" y="72" textAnchor="middle" className="cf-rep-donut-sub">Total Bills</text>
                          </svg>

                          <div className="cf-rep-donut-legend">
                            <div className="cf-rep-donut-row">
                              <span className="cf-rep-donut-lbl"><span className="cf-rep-dot green" /> Delivered</span>
                              <b>{dp.delivered} ({Math.round(pDel)}%)</b>
                            </div>
                            <div className="cf-rep-donut-row">
                              <span className="cf-rep-donut-lbl"><span className="cf-rep-dot amber" /> On Road (Dispatched)</span>
                              <b>{dp.dispatched} ({Math.round(pRoad)}%)</b>
                            </div>
                            <div className="cf-rep-donut-row">
                              <span className="cf-rep-donut-lbl"><span className="cf-rep-dot blue" /> In Godown</span>
                              <b>{dp.in_warehouse} ({Math.round(pWh)}%)</b>
                            </div>
                          </div>
                        </div>

                        <div className="cf-rep-return-bar">
                          <span>Physical Bills Returned: <b>{dp.returned_physical}</b></span>
                          <span>With Driver: <b className="text-orange">{dp.with_driver}</b></span>
                        </div>
                      </>
                    );
                  })()}
                </section>
              </div>

              {/* Financial Analytics Row: Outstanding Aging + Area-Wise Freight & Collections */}
              <div className="cf-rep-row-equal">
                {/* E. Outstanding Aging — Horizontal Stacked Distribution */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>Outstanding Aging (Baaqi Age Buckets)</h2>
                      <p>Identify overdue receivables by age window</p>
                    </div>
                  </div>
                  {(() => {
                    const buckets = [
                      { label: '0–7 Days (Current)', val: Number(agingData?.days_0_7 || 0), color: 'var(--cf-brand-blue)', dot: 'blue' },
                      { label: '8–15 Days', val: Number(agingData?.days_8_15 || 0), color: 'var(--cf-warning)', dot: 'amber' },
                      { label: '16–30 Days', val: Number(agingData?.days_16_30 || 0), color: 'var(--cf-brand-orange)', dot: 'orange' },
                      { label: '30+ Days (Overdue)', val: Number(agingData?.days_30_plus || 0), color: 'var(--cf-danger)', dot: 'danger' }
                    ];
                    const maxAge = Math.max(Number(agingData?.total || 0), buckets.reduce((s, b) => s + b.val, 0), 1);
                    return (
                      <>
                        <div className="cf-rep-stacked-bar" aria-label="Outstanding aging distribution">
                          {buckets.filter(b => b.val > 0).map((b, i) => (
                            <div
                              key={i}
                              className="cf-rep-stacked-seg"
                              style={{ width: `${(b.val / maxAge) * 100}%`, background: b.color }}
                              title={`${b.label}: ${money(b.val)}`}
                            />
                          ))}
                        </div>
                        <div className="cf-rep-aging-grid">
                          {buckets.map((b, idx) => {
                            const pct = Math.round((b.val / maxAge) * 100);
                            return (
                              <div className={`cf-rep-aging-bucket ${b.val === 0 ? 'is-zero' : ''}`} key={idx}>
                                <div className="cf-rep-aging-head">
                                  <span className={`cf-rep-dot ${b.dot}`} />
                                  <span>{b.label}</span>
                                </div>
                                <div className="cf-rep-aging-vals">
                                  <b>{money(b.val)}</b>
                                  <span>{pct}%</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </section>

                {/* F. Area-Wise Freight & Collections */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>Area-Wise Freight &amp; Collections</h2>
                      <p>Collected vs total freight across delivery areas</p>
                    </div>
                    {areaPerfData.length > 5 && (
                      <button
                        type="button"
                        className="cf-rep-toggle-btn"
                        onClick={() => setShowAllAreas(v => !v)}
                      >
                        {showAllAreas ? 'Show Top 5' : `Show All (${areaPerfData.length})`}
                      </button>
                    )}
                  </div>
                  <div className="cf-rep-area-list">
                    {(showAllAreas ? areaPerfData : areaPerfData.slice(0, 5)).map((a, idx) => {
                      const tot = Math.max(Number(a.total_freight), 1);
                      const colPct = Math.round((Number(a.collected) / tot) * 100);
                      return (
                        <div className="cf-rep-area-row" key={idx}>
                          <div className="cf-rep-area-top">
                            <span className="cf-rep-area-name">
                              {a.area} <small>({a.total_shipments} bills)</small>
                            </span>
                            <span className="cf-rep-area-nums">
                              <b>{money(a.collected)}</b> / {money(a.total_freight)} ({colPct}%)
                            </span>
                          </div>
                          <div className="cf-rep-area-bar">
                            <div className="cf-rep-area-bar-fill" style={{ width: `${Math.min(100, colPct)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                    {areaPerfData.length === 0 && <div className="empty">No area performance data yet.</div>}
                  </div>
                </section>
              </div>

              {/* Lower Analytics Row: Payment Mode Breakdown Donut + Top Customers Table */}
              <div className="cf-rep-row-lower">
                {/* G. Payment Mode Breakdown (Doughnut Chart) */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>Payment Mode Breakdown</h2>
                      <p>Cash vs UPI &amp; Bank Transfer share</p>
                    </div>
                  </div>
                  {(() => {
                    const modes = insights?.payment_methods || [];
                    const totalPaid = modes.reduce((s, m) => s + (Number(m.amount) || 0), 0);
                    const r = 46;
                    const c = 2 * Math.PI * r;
                    const modeColors = ['var(--cf-success)', 'var(--cf-brand-blue)', 'var(--cf-brand-orange)', 'var(--cf-purple)'];
                    let offset = 0;
                    return modes.length > 0 ? (
                      <div className="cf-rep-donut-layout">
                        <svg width="136" height="136" viewBox="0 0 120 120" className="cf-rep-donut-svg">
                          <circle cx="60" cy="60" r={r} fill="none" className="cf-rep-donut-track" strokeWidth="13" />
                          {modes.map((m, i) => {
                            const segLen = (Number(m.percentage) / 100) * c;
                            const stroke = m.method.toLowerCase().includes('cash')
                              ? 'var(--cf-success)'
                              : m.method.toLowerCase().includes('upi') || m.method.toLowerCase().includes('bank')
                                ? 'var(--cf-brand-blue)'
                                : modeColors[i % modeColors.length];
                            const dashOffset = -offset;
                            offset += segLen;
                            return (
                              <circle
                                key={i}
                                cx="60" cy="60" r={r} fill="none" stroke={stroke} strokeWidth="13"
                                strokeDasharray={`${segLen} ${c}`} strokeDashoffset={dashOffset}
                                transform="rotate(-90 60 60)"
                              />
                            );
                          })}
                          <text x="60" y="57" textAnchor="middle" className="cf-rep-donut-num" style={{ fontSize: '13px' }}>{money(totalPaid)}</text>
                          <text x="60" y="72" textAnchor="middle" className="cf-rep-donut-sub">Collected</text>
                        </svg>
                        <div className="cf-rep-donut-legend">
                          {modes.map((m, i) => {
                            const dotClass = m.method.toLowerCase().includes('cash')
                              ? 'green'
                              : m.method.toLowerCase().includes('upi') || m.method.toLowerCase().includes('bank')
                                ? 'blue'
                                : 'orange';
                            return (
                              <div className="cf-rep-donut-row" key={i}>
                                <span className="cf-rep-donut-lbl"><span className={`cf-rep-dot ${dotClass}`} /> {m.method}</span>
                                <b>{money(m.amount)} ({m.percentage}%)</b>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="empty">No payment mode data recorded yet.</div>
                    );
                  })()}
                </section>

                {/* H. Top Customers by Freight Volume */}
                <section className="cf-rep-panel">
                  <div className="cf-rep-panel-head">
                    <div>
                      <h2>Top Customers by Freight Volume</h2>
                      <p>Highest billing parties on your platform</p>
                    </div>
                  </div>
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th className="num">Bookings</th>
                          <th className="num">Billed</th>
                          <th className="num">Collected</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(insights?.top_customers || []).length > 0 ? (
                          (insights?.top_customers || []).map((tc, idx) => (
                            <tr key={idx}>
                              <td><b>{tc.name}</b></td>
                              <td className="num">{tc.bookings}</td>
                              <td className="num">{money(tc.billed)}</td>
                              <td className="num text-green">{money(tc.collected)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr><td colSpan={4} className="empty">No customer billing data yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* I. Busiest Delivery Routes Leaderboard */}
              <section className="cf-rep-panel">
                <div className="cf-rep-panel-head">
                  <div>
                    <h2>Busiest Delivery Routes</h2>
                    <p>Top destination corridors ranked by booking volume</p>
                  </div>
                </div>
                {(insights?.top_areas || []).length > 0 ? (
                  <div className="cf-rep-routes-grid">
                    {(insights?.top_areas || []).map((a, i) => (
                      <div className="cf-rep-route-card" key={i}>
                        <span className={`cf-rep-route-rank ${i < 3 ? 'top' : ''}`}>#{i + 1}</span>
                        <div className="cf-rep-route-info">
                          <b>{a.area}</b>
                          <small>{a.count} bookings</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty">No route volume data yet.</div>
                )}
              </section>
            </div>
          )}

          {/* Module 11: Staff Accounts & Role Permissions (Admin Only) */}
          {page === 'Staff Accounts' && userRole === 'admin' && (
            <div className="page-enter two-column-layout">
              <section className="panel form-panel">
                <div className="panel-head">
                  <div>
                    <h2>Create Staff Account</h2>
                    <p>Assign each team member an exact role so they only access and edit their own desk.</p>
                  </div>
                </div>
                <form className="formgrid" onSubmit={handleCreateStaffUser}>
                  <label className="wide">
                    Full Name *
                    <input name="name" required placeholder="e.g. Anil Kumar" />
                  </label>
                  <label>
                    Staff Email *
                    <input name="email" type="email" required placeholder="anil@cargoflow.com" />
                  </label>
                  <label>
                    Password *
                    <input name="password" type="password" required minLength={4} placeholder="Set password" />
                  </label>
                  <label>
                    Role / Account Type *
                    <select name="role" defaultValue="booking_clerk">
                      <option value="booking_clerk">Booking Clerk (Customers, Bookings, Warehouse, Dispatch)</option>
                      <option value="cashier">Cashier (Baaqi Collections, Drawer Verification, Reports)</option>
                      <option value="driver">Driver (View Assigned Dispatches & Return Status)</option>
                      <option value="admin">Admin / Owner (Full Access + Staff Management)</option>
                    </select>
                  </label>
                  <label>
                    Mobile Number (Optional)
                    <input name="phone" placeholder="Optional" />
                  </label>
                  <div className="form-actions wide">
                    <button type="submit" className="primary"><Plus size={15}/> Create Staff Account</button>
                  </div>
                </form>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Registered Staff Accounts ({staffUsers.length})</h2>
                    <p>Activate or disable staff logins anytime.</p>
                  </div>
                </div>
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {staffUsers.map(u => (
                        <tr key={u.id}>
                          <td><b>{u.name}</b></td>
                          <td>{u.email}</td>
                          <td><span className="type-badge">{ROLE_LABELS[u.role] || u.role}</span></td>
                          <td><span className={`pill ${u.active ? 'paid' : 'unpaid'}`}>{u.active ? 'Active' : 'Disabled'}</span></td>
                          <td>
                            {u.email !== currentUser?.email && (
                              <button className="secondary" onClick={() => handleToggleStaffUser(u.id)}>
                                {u.active ? 'Disable' : 'Enable'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Footer */}
          <footer>
            CargoFlow Transport Operations System <span>·</span> v1.1.0 <span>·</span> High Density Workspace
          </footer>
        </div>
      </main>

      {/* --- MODAL 1: Detailed Bill View (Booking, Dispatch, Return, Delivery & Payment History) --- */}
      {selectedBill && (
        <div className="modal-overlay" onClick={() => setSelectedBill(null)}>
          <div className="modal-content modal-wide cf-bill-detail-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Bill Details: {selectedBill.bill_number}</h2>
                <p>Complete lifecycle: Booking, Dispatch, Physical Bill Return, Delivery &amp; Payment History</p>
              </div>
              <button className="modal-close" onClick={() => setSelectedBill(null)}><X size={18} /></button>
            </div>

            <div className="modal-body">
              <div className="cf-bd-top-strip">
                <div className="cf-bd-stat">
                  <small>Total Freight</small>
                  <b className="text-blue">{money(selectedBill.total_freight)}</b>
                </div>
                <div className="cf-bd-stat">
                  <small>Amount Paid</small>
                  <b className="text-green">{money(selectedBill.paid)}</b>
                </div>
                <div className="cf-bd-stat">
                  <small>Outstanding</small>
                  <b className="text-orange">{money(selectedBill.outstanding)}</b>
                </div>
                <div className="cf-bd-stat">
                  <small>Payment &amp; Payer</small>
                  <b>{selectedBill.payment_terms} · {selectedBill.payer_name}</b>
                </div>
              </div>

              <div className="cf-bd-parties-grid">
                <div className="cf-bd-field">
                  <small>Booking Customer</small>
                  <b>{billDetailData?.customer?.name || selectedBill.booking_party_name || selectedBill.sender}</b>
                  {billDetailData?.customer?.customer_code && <span>{billDetailData.customer.customer_code}</span>}
                </div>
                <div className="cf-bd-field">
                  <small>Goods &amp; Packages</small>
                  <b>{selectedBill.goods_description}</b>
                  <span>{selectedBill.quantity} Pkgs</span>
                </div>
                <div className="cf-bd-field">
                  <small>Sender (Consignor)</small>
                  <b>{selectedBill.sender}</b>
                  {selectedBill.sender_mobile && <span>{selectedBill.sender_mobile}</span>}
                </div>
                <div className="cf-bd-field">
                  <small>Receiver (Consignee)</small>
                  <b>{selectedBill.receiver}</b>
                  <span>{selectedBill.receiver_mobile ? `${selectedBill.receiver_mobile} · ` : ''}{selectedBill.area}, {selectedBill.city}</span>
                  {billDetailData?.booking?.delivery_address && <span>{billDetailData.booking.delivery_address}</span>}
                </div>
              </div>

              {/* Dispatch History */}
              {billDetailData?.runsheet_history && billDetailData.runsheet_history.length > 0 && (
                <div className="cf-bd-section">
                  <h4>Dispatch &amp; Driver History</h4>
                  {billDetailData.runsheet_history.map((rh: any, idx: number) => (
                    <div className="cf-bd-history-row" key={idx}>
                      <span><b>{rh.runsheet_number}</b> ({rh.date}) · Driver: {rh.driver_name} ({rh.vehicle_number})</span>
                      <span className="pill partial">{rh.delivery_status}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Payment History */}
              {billDetailData?.payments && billDetailData.payments.length > 0 && (
                <div className="cf-bd-section">
                  <h4>Payment History</h4>
                  {billDetailData.payments.map((pm: any) => (
                    <div className="cf-bd-history-row" key={pm.id}>
                      <span><b>{money(pm.amount)}</b> via {pm.payment_method} · By {pm.collected_by}</span>
                      <span className={`pill ${pm.cash_verified ? 'paid' : 'partial'}`}>
                        {pm.cash_verified ? 'Verified' : 'Pending Verification'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Physical Bill Return & Delivery Outcome */}
              <div className="cf-bd-pod-box">
                <ShieldCheck size={18} className={selectedBill.bill_return_status.includes('Returned') ? 'text-green' : 'text-orange'} />
                <div>
                  <b>Delivery: {selectedBill.delivery_status} · Physical Bill: {selectedBill.bill_return_status}</b>
                  <p>{selectedBill.pod_receiver_name ? `Signed by: ${selectedBill.pod_receiver_name} · ` : ''}{selectedBill.pod_remarks || 'Awaiting office return / POD remarks'}</p>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <a
                href={`${API}/bills/${selectedBill.bill_number}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="primary-sm"
              >
                <Download size={14} /> Download Bill PDF
              </a>
              {selectedBill.outstanding > 0 && (
                <button
                  className="secondary"
                  onClick={() => {
                    setPaymentModalBill(selectedBill);
                    setSelectedBill(null);
                  }}
                >
                  <IndianRupee size={14} /> Collect Payment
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

      {/* --- MODAL 3: Reconcile Physical Bill Return & Delivery Outcome --- */}
      {podModalBill && (
        <div className="modal-overlay" onClick={() => setPodModalBill(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Reconcile Bill Return: {podModalBill.bill_number}</h2>
                <p>Receiver: <b>{podModalBill.receiver}</b> {podModalBill.runsheet_number ? `· Dispatch: ${podModalBill.runsheet_number} (${podModalBill.driver_name})` : ''}</p>
              </div>
              <button className="modal-close" onClick={() => setPodModalBill(null)}><X size={18}/></button>
            </div>

            <form onSubmit={handleReconcilePOD}>
              <div className="modal-body formgrid tight-grid">
                <div className="wide pod-banner">
                  <ClipboardCheck size={18}/>
                  <div>
                    <b>Physical Bill Return Check</b>
                    <small>Driver brings ALL physical bills back to the office — delivered, unpaid, or undelivered.</small>
                  </div>
                </div>

                <label className="wide checkbox-inline-label">
                  <input type="checkbox" name="physical_bill_returned" defaultChecked={true} />
                  <span>Physical Bill Returned to Office by Driver</span>
                </label>

                <label>
                  Delivery Outcome *
                  <select name="delivery_status" defaultValue="Delivered">
                    <option value="Delivered">Delivered to Receiver</option>
                    <option value="Undelivered">Undelivered (Return Goods to Godown)</option>
                  </select>
                </label>

                <label className="checkbox-inline-label" style={{ alignSelf: 'end', paddingBottom: '8px' }}>
                  <input type="checkbox" name="pod_collected" defaultChecked={true} />
                  <span>Signed / Stamped POD?</span>
                </label>

                <label className="wide">
                  Receiver / Signatory Name
                  <input name="receiver_name" defaultValue={podModalBill.receiver} placeholder="Person who signed or office remark" />
                </label>

                <label>
                  Cash / Amount Collected by Driver (₹)
                  <input
                    name="payment_amount"
                    type="number"
                    min="0"
                    max={podModalBill.outstanding}
                    defaultValue={podModalBill.payment_terms === 'To Pay' ? podModalBill.outstanding : 0}
                  />
                  <small>Leave 0 if unpaid (TBB/Credit) or undelivered</small>
                </label>

                <label>
                  Payment Mode (if collected)
                  <select name="payment_method" defaultValue="Cash">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                </label>

                <label className="wide">
                  Office Reconciliation Remarks
                  <input name="remarks" defaultValue="Physical bill returned to office." />
                </label>
              </div>

              <div className="modal-footer">
                <button className="secondary" type="button" onClick={() => setPodModalBill(null)}>Cancel</button>
                <button className="primary-sm" type="submit"><Check size={14}/> Save Reconciliation</button>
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
                <p>Assign vehicle & driver for {runsheetSelectedBills.length} selected bills</p>
              </div>
              <button className="modal-close" onClick={() => setCreateRunsheetOpen(false)}><X size={18}/></button>
            </div>

            <form onSubmit={handleCreateRunsheet}>
              <div className="modal-body formgrid tight-grid">
                <label>
                  Vehicle *
                  <select
                    name="vehicle_number"
                    value={selectedRunsheetVehicle}
                    onChange={e => {
                      const vno = e.target.value;
                      setSelectedRunsheetVehicle(vno);
                      const found = vehicles.find(v => v.vehicle_number === vno);
                      if (found) {
                        setRunsheetDriverName(found.driver_name);
                        setRunsheetDriverMobile(found.driver_mobile);
                      }
                    }}
                    required
                  >
                    <option value="">-- Select Registered Vehicle --</option>
                    {vehicles.map((v: any) => (
                      <option key={v.vehicle_number} value={v.vehicle_number}>
                        {v.vehicle_number} ({v.vehicle_type})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Driver Name *
                  <input
                    name="driver_name"
                    required
                    value={runsheetDriverName}
                    onChange={e => setRunsheetDriverName(toTitleCase(e.target.value))}
                    placeholder="Enter driver name"
                  />
                </label>

                <label>
                  Driver Mobile *
                  <input
                    name="driver_mobile"
                    required
                    value={runsheetDriverMobile}
                    onChange={e => setRunsheetDriverMobile(e.target.value)}
                    placeholder="Enter driver mobile"
                  />
                </label>

                <label>
                  Delivery Route / Area *
                  <input
                    name="route_area"
                    required
                    defaultValue={
                      Array.from(new Set(
                        (warehouseData?.inventory || [])
                          .filter((i: any) => runsheetSelectedBills.includes(i.bill_id))
                          .map((i: any) => i.delivery_area)
                      )).join(' - ') || ''
                    }
                    placeholder="e.g. Vashi - Nerul Sector"
                  />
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

      {/* --- MODAL 5: Booking Preview Before Saving --- */}
      {bookingPreviewOpen && (
        <div className="modal-overlay" onClick={() => setBookingPreviewOpen(false)}>
          <div className="modal-content modal-wide cf-bill-preview-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Bill Preview (Before Saving)</h2>
                <p>Verify booking customer, sender, receiver, itemized goods, and payer details.</p>
              </div>
              <button className="modal-close" onClick={() => setBookingPreviewOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div className="cf-bill-doc">
                <div className="cf-bill-doc-head">
                  <div className="cf-bill-doc-brand">
                    <strong>Cargo<span>Flow</span> Transport</strong>
                    <small>Lorry Receipt (LR) / Consignment Freight Bill</small>
                  </div>
                  <div className="cf-bill-doc-meta">
                    <span>Bill No: <b>Pending Save</b></span>
                    <span>Date: <b>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</b></span>
                  </div>
                </div>

                <div className="cf-bill-doc-parties">
                  <div className="cf-bill-doc-party">
                    <small>Booking Customer</small>
                    <b>{selectedBookingCustomer?.name || 'Not selected'}</b>
                    <span>{selectedBookingCustomer?.customer_code || '—'}</span>
                  </div>
                  <div className="cf-bill-doc-party">
                    <small>Sender (Consignor)</small>
                    <b>{senderNameInput || '—'}</b>
                    <span>{senderMobileInput || 'No mobile'}</span>
                  </div>
                  <div className="cf-bill-doc-party">
                    <small>Receiver (Consignee)</small>
                    <b>{receiverNameInput || '—'}</b>
                    <span>{receiverMobileInput ? `${receiverMobileInput} · ` : ''}{deliveryAddressInput || '—'}, {deliveryAreaInput || '—'}{destinationCityInput ? `, ${destinationCityInput}` : ''}</span>
                  </div>
                </div>

                <table className="cf-bill-doc-table">
                  <thead>
                    <tr>
                      <th>Goods / Item</th>
                      <th>Packing</th>
                      <th className="num">Qty</th>
                      <th className="num">Rate</th>
                      <th className="num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookingItems.map((it, i) => (
                      <tr key={i}>
                        <td><b>{it.goods_name || '—'}</b></td>
                        <td>{it.package_type}</td>
                        <td className="num">{it.quantity}</td>
                        <td className="num">{money(it.item_rate)}</td>
                        <td className="num"><b>{money(it.total_amount)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="cf-bill-doc-summary">
                  <div className="cf-bill-doc-terms">
                    <span>Total Packages: <b>{totalPackagesCount} Pkgs</b>{optionalWeight ? ` · ${optionalWeight} kg` : ''}</span>
                    <span>Payment Terms: <b>{paymentTermsInput}</b></span>
                    <span>Payer: <b>{resolvedPayerName}</b></span>
                  </div>
                  <div className="cf-bill-doc-totals">
                    <div className="cf-bill-doc-row">
                      <span>Goods Subtotal</span>
                      <span>{money(itemsSubtotal)}</span>
                    </div>
                    <div className="cf-bill-doc-row">
                      <span>Labour / Hamali</span>
                      <span>{money(loadingCharge)}</span>
                    </div>
                    <div className="cf-bill-doc-row">
                      <span>Door Delivery Fee</span>
                      <span>{money(deliveryFee)}</span>
                    </div>
                    <div className="cf-bill-doc-row grand">
                      <span>Grand Total</span>
                      <strong>{money(grandTotalAmount)}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="cf-bk-btn-secondary" type="button" onClick={() => setBookingPreviewOpen(false)}>Back to Edit</button>
              <button className="cf-bk-btn-primary" type="button" disabled={!selectedBookingCustomer || bookingSaving} onClick={() => submitBookingAction('save')}>
                <PackagePlus size={14} /> {bookingSaving ? 'Saving...' : 'Save Booking'}
              </button>
              <button className="cf-bk-btn-print" type="button" disabled={!selectedBookingCustomer || bookingSaving} onClick={() => submitBookingAction('print')}>
                <FileText size={14} /> {bookingSaving ? 'Generating PDF...' : 'Save & Print Bill'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 6: Warehouse Loading List --- */}
      {loadingListOpen && (
        <div className="modal-overlay" onClick={() => setLoadingListOpen(false)}>
          <div className="modal-content modal-wide" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Godown Loading List ({runsheetSelectedBills.length} Bills)</h2>
                <p>Check parcels before loading onto the delivery vehicle.</p>
              </div>
              <button className="modal-close" onClick={() => setLoadingListOpen(false)}><X size={18}/></button>
            </div>
            <div className="modal-body">
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr><th>Bill No</th><th>Receiver</th><th>Area</th><th>Goods</th><th>Pieces</th><th>Freight</th></tr>
                  </thead>
                  <tbody>
                    {(warehouseData?.inventory || []).filter((i: any) => runsheetSelectedBills.includes(i.bill_id)).map((i: any) => (
                      <tr key={i.bill_id}>
                        <td className="billno">{i.bill_number}</td>
                        <td><b>{i.receiver}</b></td>
                        <td>{i.delivery_area}</td>
                        <td>{i.goods_description}</td>
                        <td>{i.quantity}</td>
                        <td><b>{money(i.total_freight)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button className="secondary" type="button" onClick={() => window.print()}>Print Loading List</button>
              <button className="primary-sm" type="button" onClick={() => { setLoadingListOpen(false); setCreateRunsheetOpen(true); }}>
                <Truck size={14}/> Proceed to Dispatch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Reusable Bill Table with Date, Sticky Header & Clean Enterprise Spacing
function BillTable({
  bills,
  selectedBillId = null,
  onView,
  onPay,
  onReconcile,
  compactHeight = false
}: {
  bills: Bill[];
  selectedBillId?: number | null;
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
            <th>Date</th>
            <th>Sender</th>
            <th>Receiver</th>
            <th>Destination</th>
            <th>Total</th>
            <th>Paid</th>
            <th>Outstanding</th>
            <th>Delivery</th>
            <th>Bill Return</th>
            <th>Payment</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {(Array.isArray(bills) && bills.length > 0) ? (
            bills.map(b => (
              <tr key={b.id} className={selectedBillId === b.id ? 'selected-row' : undefined}>
                <td className="billno" onClick={() => onView(b)} style={{ cursor: 'pointer' }}>
                  {b.bill_number}
                </td>
                <td>{(b.booking_date || b.created_at || '').slice(0, 10)}</td>
                <td>{b.sender}</td>
                <td>
                  <b>{b.receiver}</b>
                  {b.receiver_mobile && <small className="sub-sender">{b.receiver_mobile}</small>}
                </td>
                <td>{b.area}, {b.city}</td>
                <td><b>{money(b.total_freight)}</b></td>
                <td className="text-green">{money(b.paid)}</td>
                <td className={b.outstanding > 0 ? 'text-orange font-bold' : ''}>
                  {money(b.outstanding)}
                </td>
                <td>
                  <span className={`pill-status ${b.delivery_status.toLowerCase().replace(/\s+/g, '-')}`}>
                    {b.delivery_status === 'In Warehouse' ? 'In Godown' : b.delivery_status}
                  </span>
                </td>
                <td>
                  <span className={`pill-pod ${b.bill_return_status.includes('Returned') ? 'pod-yes' : 'pod-no'}`}>
                    {b.bill_return_status}
                  </span>
                </td>
                <td>
                  <span className={`pill ${b.payment_status === 'Fully Paid' ? 'paid' : b.payment_status === 'Partially Paid' ? 'partial' : 'unpaid'}`}>
                    {b.payment_status === 'Fully Paid' ? 'Paid' : b.payment_status === 'Partially Paid' ? 'Partial' : 'Unpaid'}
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
                      <Download size={14}/>
                    </a>
                    <button className="action-icon-btn" onClick={() => onView(b)} title="View Detailed Bill">
                      <Eye size={14}/>
                    </button>
                    {b.outstanding > 0 && (
                      <button className="action-icon-btn pay-btn" onClick={() => onPay(b)} title="Collect Payment">
                        <IndianRupee size={14}/>
                      </button>
                    )}
                    {b.bill_return_status === 'With Driver' && (
                      <button className="action-icon-btn pod-btn" onClick={() => onReconcile(b)} title="Reconcile Bill Return">
                        <ClipboardCheck size={14}/>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={12} className="empty">
                No transport bills found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// Reusable Webpage Suggestion Dropdown (Portal-rendered so it is NEVER clipped or hidden)
function SuggestInput({
  value,
  onChange,
  onSelect,
  options,
  placeholder,
  required = false,
  className = '',
  dropdownClassName = '',
  name
}: {
  value: string;
  onChange: (val: string) => void;
  onSelect?: (opt: { value: string; meta?: string }) => void;
  options: Array<{ value: string; meta?: string }>;
  placeholder?: string;
  required?: boolean;
  className?: string;
  dropdownClassName?: string;
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 220 });
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = (value || '').trim().toLowerCase();
    if (!q) return options.slice(0, 14);
    return options.filter(o => o.value.toLowerCase().includes(q)).slice(0, 14);
  }, [value, options]);

  const updatePos = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 190)
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onScrollOrResize = () => updatePos();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  return (
    <div className="suggest-wrap">
      <input
        ref={inputRef}
        name={name}
        autoComplete="off"
        required={required}
        value={value}
        className={className}
        placeholder={placeholder}
        onFocus={() => {
          updatePos();
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        onChange={e => {
          onChange(e.target.value);
          updatePos();
          setOpen(true);
        }}
      />
      {open && filtered.length > 0 && createPortal(
        <div
          className={`suggestions web-suggestions portal-suggestions ${dropdownClassName}`.trim()}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: `${coords.width}px`,
            zIndex: 9999
          }}
        >
          {filtered.map((opt, idx) => (
            <button
              type="button"
              key={`${opt.value}-${idx}`}
              onMouseDown={e => {
                e.preventDefault();
                onChange(opt.value);
                if (onSelect) onSelect(opt);
                setOpen(false);
              }}
            >
              <span>{opt.value}</span>
              {opt.meta && <small>{opt.meta}</small>}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
