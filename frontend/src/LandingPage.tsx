import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, CheckCircle2, ClipboardCheck, ShieldCheck,
  Truck, Warehouse, Wallet, PackagePlus, Lock, Users, ReceiptText,
  BarChart3, Sun, Moon, Monitor, Menu, X, ChevronDown
} from 'lucide-react';

type ThemeMode = 'dark' | 'light' | 'system';

interface LandingPageProps {
  apiBase: string;
  onLoginSuccess: (token: string, user: any) => void;
  isAuthenticated: boolean;
  onEnterApp: () => void;
  themeMode?: ThemeMode;
  resolvedTheme?: 'dark' | 'light';
  onThemeChange?: (mode: ThemeMode) => void;
}

const SHOWCASE_VIEWS = [
  {
    key: 'overview',
    tab: 'Operations Overview',
    title: 'Transport Operations Command Center',
    desc: 'Monitor total bookings, freight billed, collections, outstanding Baaqi, godown staging, active dispatches, and cash awaiting verification in one view.',
    tags: ['4 Financial KPIs', '7 Live Pipeline Stages', 'Recent Bills Filter', 'Quick Desk Actions']
  },
  {
    key: 'booking',
    tab: 'Booking & Billing',
    title: 'Multi-Goods Counter Booking & LR PDF',
    desc: 'Track Booking Customer, Sender, Receiver, and Payer separately with cascading State → District → Place routing and live Qty × Rate = Amount calculation.',
    tags: ['Auto CUS-ID Lookup', 'Multi-Goods Table', 'Bill Preview Modal', 'Two-Copy LR PDF']
  },
  {
    key: 'dispatch',
    tab: 'Warehouse & Dispatch',
    title: 'Godown Sorting, Loading Lists & DRS',
    desc: 'Group godown stock by delivery locality, print Loading Lists, assign drivers and vehicles on Dispatch Runsheets (DRS), and reconcile physical bill returns.',
    tags: ['Area Sorting', 'Loading List Print', 'Driver Trip Challan', 'Bill Return Check-In']
  },
  {
    key: 'analytics',
    tab: 'Reports & Analytics',
    title: 'Recovery, Aging & Route Intelligence',
    desc: 'Track 7-day billed vs collected trends, shipment pipeline distribution, 0–30+ day Baaqi aging buckets, payment modes, and top freight corridors.',
    tags: ['7-Day Trend', 'Baaqi Aging Buckets', 'Payment Mode Share', 'Top Customers']
  }
] as const;

const WORKFLOW_STAGES = [
  { num: '01', title: 'Create Booking', desc: 'Record booking customer, sender, receiver, destination routing, and itemized goods.' },
  { num: '02', title: 'Generate Transport Bill', desc: 'Calculate freight, labour, and delivery fees, then issue a numbered LR transport bill.' },
  { num: '03', title: 'Manage Goods', desc: 'Sort incoming parcels by delivery area in the Warehouse / Godown queue.' },
  { num: '04', title: 'Dispatch Shipment', desc: 'Assign vehicle and driver on a Dispatch Runsheet and hand over physical bills.' },
  { num: '05', title: 'Reconcile Bills', desc: 'Check in all returned physical bills, POD remarks, and undelivered returns.' },
  { num: '06', title: 'Track Collections', desc: 'Verify driver cash deposits at the Cashier Desk and monitor pending Baaqi.' }
];

const FAQ_ITEMS = [
  {
    q: 'What is CargoFlow?',
    a: 'CargoFlow is a Transport Operations Management System built to manage bookings, digital transport billing (LR), godown staging, dispatch runsheets, physical bill returns, collections, and business analytics in one connected workspace.'
  },
  {
    q: 'Which transport operations can I manage?',
    a: 'You can manage customer & party records, counter bookings, bill register records, warehouse sorting, dispatch runsheets, bill return reconciliation, outstanding balance (Baaqi) tracking, cashier cash verification, and staff accounts.'
  },
  {
    q: 'Can I manage customer and party records?',
    a: 'Yes. Each party receives an internal CUS-ID, supports optional mobile/email/GST details, duplicate party checks, credit limits, and multiple saved delivery addresses with cascading State, District, and Place lookup.'
  },
  {
    q: 'Does CargoFlow support transport billing?',
    a: 'Yes. Bookings support multiple goods line items with live Qty × Rate = Amount calculation, optional labour and door delivery charges, payment terms (To Pay, Paid, Monthly Account), bill preview, and downloadable PDFs.'
  },
  {
    q: 'Can I monitor warehouse and dispatch operations?',
    a: 'Yes. The Warehouse desk groups pending parcels by destination area and generates Loading Lists, while the Dispatch desk assigns vehicles, drivers, and physical bills to Dispatch Runsheets.'
  },
  {
    q: 'Can I view outstanding balances and collections?',
    a: 'Yes. The Pending Balance (Baaqi) and Cashier Desk modules track unpaid and partially paid bills, age overdue receivables (0–7, 8–15, 16–30, 30+ days), verify driver cash deposits, and generate payment receipts.'
  },
  {
    q: 'Does CargoFlow provide business reports?',
    a: 'Yes. The Reports & Analytics center shows recovery rate, average bill value, delivery completion, 7-day billed vs collected trends, shipment pipeline distribution, aging buckets, payment mode breakdown, and top customers.'
  },
  {
    q: 'Can different staff members have separate access?',
    a: 'Yes. CargoFlow includes role-based staff accounts (Admin, Booking Clerk, Cashier, and Driver) so each team member accesses only their assigned operational desks.'
  }
];

const QUICK_ACCOUNTS = [
  { label: 'Admin', email: 'admin@cargoflow.com', pass: 'admin123' },
  { label: 'Booking Clerk', email: 'booking@cargoflow.com', pass: 'clerk123' },
  { label: 'Cashier', email: 'cashier@cargoflow.com', pass: 'cashier123' },
  { label: 'Driver', email: 'driver@cargoflow.com', pass: 'driver123' }
];

export default function LandingPage({
  apiBase,
  onLoginSuccess,
  isAuthenticated,
  onEnterApp,
  themeMode = 'dark',
  resolvedTheme = 'dark',
  onThemeChange
}: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeShowcase, setActiveShowcase] = useState<(typeof SHOWCASE_VIEWS)[number]['key']>('overview');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [liveStats, setLiveStats] = useState({
    bookings: 48,
    total_freight: 284500,
    collected: 196000,
    outstanding: 88500,
    in_warehouse: 14,
    active_dispatches: 6,
    unreturned_bills: 9,
    is_live: false
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetch(`${apiBase}/reports/summary`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && typeof d.bookings === 'number') {
          setLiveStats({
            bookings: d.bookings ?? 0,
            total_freight: Number(d.total_freight ?? 0),
            collected: Number(d.collected ?? 0),
            outstanding: Number(d.outstanding ?? 0),
            in_warehouse: d.in_warehouse_bills ?? 0,
            active_dispatches: d.active_dispatches ?? 0,
            unreturned_bills: d.unreturned_bills ?? 0,
            is_live: true
          });
        }
      })
      .catch(() => {});
  }, [apiBase]);

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

  const handleOpenWorkspace = () => {
    setMobileMenuOpen(false);
    if (isAuthenticated) {
      onEnterApp();
    } else {
      setLoginOpen(true);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const r = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Invalid email or password');
      setLoginOpen(false);
      onLoginSuccess(d.access_token, d.user);
    } catch (err: any) {
      setAuthError(err.message || 'Unable to sign in');
    } finally {
      setAuthLoading(false);
    }
  };

  const currentShowcase = SHOWCASE_VIEWS.find(v => v.key === activeShowcase) || SHOWCASE_VIEWS[0];
  const recoveryRate = liveStats.total_freight > 0
    ? Math.round((liveStats.collected / liveStats.total_freight) * 100)
    : 0;

  return (
    <div className="cf-lp-root">
      {/* 1. Sticky Navigation */}
      <header className={`cf-lp-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="cf-lp-nav-inner">
          <a href="#top" className="cf-lp-brand" aria-label="CargoFlow Home">
            <img
              src={resolvedTheme === 'light' ? '/cargoflow-logo.png' : '/cargoflow-logo-sidebar.png'}
              alt="CargoFlow"
              className="cf-lp-brand-img"
            />
          </a>

          <nav className="cf-lp-nav-links" aria-label="Primary">
            <a href="#product">Product</a>
            <a href="#features">Features</a>
            <a href="#solutions">Solutions</a>
            <a href="#analytics">Analytics</a>
            <a href="#faq">About</a>
          </nav>

          <div className="cf-lp-nav-actions">
            {onThemeChange && (
              <div className="theme-switcher" role="group" aria-label="Theme mode">
                <button
                  type="button"
                  className={`theme-btn ${themeMode === 'dark' ? 'active' : ''}`}
                  onClick={() => onThemeChange('dark')}
                  aria-pressed={themeMode === 'dark'}
                  title="Dark Theme (Obsidian Graphite)"
                >
                  <Moon size={13} />
                  <span className="theme-btn-label">Dark</span>
                </button>
                <button
                  type="button"
                  className={`theme-btn ${themeMode === 'light' ? 'active' : ''}`}
                  onClick={() => onThemeChange('light')}
                  aria-pressed={themeMode === 'light'}
                  title="Light Theme (Porcelain Slate)"
                >
                  <Sun size={13} />
                  <span className="theme-btn-label">Light</span>
                </button>
                <button
                  type="button"
                  className={`theme-btn ${themeMode === 'system' ? 'active' : ''}`}
                  onClick={() => onThemeChange('system')}
                  aria-pressed={themeMode === 'system'}
                  title="System Theme"
                >
                  <Monitor size={13} />
                  <span className="theme-btn-label">System</span>
                </button>
              </div>
            )}

            {isAuthenticated ? (
              <button type="button" className="cf-lp-btn-primary" onClick={onEnterApp}>
                Open Workspace <ArrowUpRight size={15} />
              </button>
            ) : (
              <>
                <button type="button" className="cf-lp-btn-ghost" onClick={() => setLoginOpen(true)}>
                  Login
                </button>
                <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                  Get Started <ArrowUpRight size={15} />
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            className="cf-lp-mobile-trigger"
            onClick={() => setMobileMenuOpen(v => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        <div className={`cf-lp-mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="cf-lp-mobile-links">
            <a href="#product" onClick={() => setMobileMenuOpen(false)}>Product</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#solutions" onClick={() => setMobileMenuOpen(false)}>Solutions</a>
            <a href="#analytics" onClick={() => setMobileMenuOpen(false)}>Analytics</a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)}>About</a>
          </div>
          <div className="cf-lp-mobile-actions">
            {onThemeChange && (
              <div className="theme-switcher" role="group" aria-label="Mobile theme mode">
                <button type="button" className={`theme-btn ${themeMode === 'dark' ? 'active' : ''}`} onClick={() => onThemeChange('dark')}>
                  <Moon size={13} />
                </button>
                <button type="button" className={`theme-btn ${themeMode === 'light' ? 'active' : ''}`} onClick={() => onThemeChange('light')}>
                  <Sun size={13} />
                </button>
                <button type="button" className={`theme-btn ${themeMode === 'system' ? 'active' : ''}`} onClick={() => onThemeChange('system')}>
                  <Monitor size={13} />
                </button>
              </div>
            )}
            {isAuthenticated ? (
              <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                Open Workspace <ArrowUpRight size={15} />
              </button>
            ) : (
              <>
                <button type="button" className="cf-lp-btn-ghost" onClick={() => { setMobileMenuOpen(false); setLoginOpen(true); }}>
                  Login
                </button>
                <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                  Get Started <ArrowUpRight size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section id="top" className="cf-lp-hero">
        <div className="cf-lp-container cf-lp-hero-grid">
          <div>
            <span className="cf-lp-eyebrow">TRANSPORT OPERATIONS MANAGEMENT SOFTWARE</span>
            <h1>
              Every transport operation.<br />
              One intelligent workspace.
            </h1>
            <p className="cf-lp-hero-desc">
              Manage bookings, transport bills, warehouse operations, dispatch, collections, and business performance — all from one connected platform.
            </p>
            <div className="cf-lp-hero-ctas">
              <a href="#product" className="cf-lp-cta-lg">
                Explore CargoFlow <ArrowRight size={16} />
              </a>
              <a href="#showcase" className="cf-lp-cta-sec">
                View Product
              </a>
            </div>
            <div className="cf-lp-hero-note">Built for modern transport operations.</div>
          </div>

          {/* Layered Product UI Composition */}
          <div className="cf-lp-hero-stage">
            <div className="cf-lp-ui-window">
              <div className="cf-lp-ui-topbar">
                <span><b>CargoFlow</b> · Transport Operations Dashboard</span>
                <span className="cf-lp-ui-badge">{liveStats.is_live ? 'LIVE WORKSPACE' : 'DEMO PREVIEW'}</span>
              </div>
              <div className="cf-lp-ui-body">
                <div className="cf-lp-ui-kpis">
                  <div className="cf-lp-ui-kpi">
                    <small>Bookings</small>
                    <b className="blue">{liveStats.bookings}</b>
                  </div>
                  <div className="cf-lp-ui-kpi">
                    <small>Freight Billed</small>
                    <b>{formatMoney(liveStats.total_freight)}</b>
                  </div>
                  <div className="cf-lp-ui-kpi">
                    <small>Collected</small>
                    <b className="green">{formatMoney(liveStats.collected)}</b>
                  </div>
                  <div className="cf-lp-ui-kpi">
                    <small>Outstanding</small>
                    <b className="orange">{formatMoney(liveStats.outstanding)}</b>
                  </div>
                </div>

                <div className="cf-lp-ui-subgrid">
                  <div className="cf-lp-ui-card">
                    <span className="cf-lp-ui-card-title">Booking &amp; Billing Counter</span>
                    <div className="cf-lp-ui-line"><span>Separate Party / Sender / Receiver</span><b>LR PDF</b></div>
                    <div className="cf-lp-ui-line"><span>Multi-Goods Qty × Rate Sync</span><b>Auto</b></div>
                    <div className="cf-lp-ui-line"><span>Recovery Rate</span><b>{recoveryRate}%</b></div>
                  </div>
                  <div className="cf-lp-ui-card">
                    <span className="cf-lp-ui-card-title">Live Operations Pipeline</span>
                    <div className="cf-lp-ui-line"><span>In Godown</span><b>{liveStats.in_warehouse}</b></div>
                    <div className="cf-lp-ui-line"><span>Active Dispatches</span><b>{liveStats.active_dispatches}</b></div>
                    <div className="cf-lp-ui-line"><span>With Driver</span><b>{liveStats.unreturned_bills}</b></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Trust / Capabilities Strip */}
      <section id="product" className="cf-lp-cap-strip">
        <div className="cf-lp-container cf-lp-cap-inner">
          <span className="cf-lp-cap-label">Everything your transport business needs to stay in control.</span>
          <div className="cf-lp-cap-items">
            <span className="cf-lp-cap-pill"><PackagePlus size={14} /> Booking</span>
            <span className="cf-lp-cap-pill"><ReceiptText size={14} /> Billing</span>
            <span className="cf-lp-cap-pill"><Warehouse size={14} /> Warehouse</span>
            <span className="cf-lp-cap-pill"><Truck size={14} /> Dispatch</span>
            <span className="cf-lp-cap-pill"><Wallet size={14} /> Collections</span>
            <span className="cf-lp-cap-pill"><BarChart3 size={14} /> Analytics</span>
          </div>
        </div>
      </section>

      {/* 4. Product Overview Section */}
      <section id="features" className="cf-lp-section alt">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">UNIFIED TRANSPORT PLATFORM</span>
            <h2>Your entire transport workflow. Connected.</h2>
            <p>CargoFlow brings the essential operations of your transport business into a unified digital workspace.</p>
          </div>

          <div className="cf-lp-split">
            <div className="cf-lp-split-copy">
              <div className="cf-lp-feature-block">
                <h3><PackagePlus size={16} /> A. Booking &amp; Billing</h3>
                <p>Create transport bookings with separate Booking Customer, Sender, Receiver, and Payer records. Add multiple goods rows with automatic Qty × Rate totals and generate numbered LR bills.</p>
              </div>
              <div className="cf-lp-feature-block">
                <h3><Users size={16} /> B. Customer Management</h3>
                <p>Maintain party records with auto-assigned CUS-IDs, optional mobile/email/GST fields, credit limits, and multiple saved delivery addresses with State → District → Place lookup.</p>
              </div>
            </div>

            <div className="cf-lp-ui-window">
              <div className="cf-lp-ui-topbar">
                <span><b>Counter Workspace</b> · Booking &amp; Party Records</span>
                <span className="cf-lp-ui-badge">LR + CUS-ID</span>
              </div>
              <div className="cf-lp-ui-body">
                <div className="cf-lp-ui-card">
                  <span className="cf-lp-ui-card-title">Connected Party &amp; Goods Entry</span>
                  <div className="cf-lp-ui-line"><span>Customer Directory</span><b>CUS-ID + Multi-Branch</b></div>
                  <div className="cf-lp-ui-line"><span>Route Lookup</span><b>State → District → Place</b></div>
                  <div className="cf-lp-ui-line"><span>Bill Register Search</span><b>Bill No · Mobile · Date</b></div>
                  <div className="cf-lp-ui-line"><span>Printable Document</span><b>Two-Copy LR PDF</b></div>
                </div>
              </div>
            </div>
          </div>

          <div className="cf-lp-split">
            <div className="cf-lp-ui-window">
              <div className="cf-lp-ui-topbar">
                <span><b>Godown &amp; Linehaul</b> · Dispatch &amp; Returns</span>
                <span className="cf-lp-ui-badge">DRS + POD</span>
              </div>
              <div className="cf-lp-ui-body">
                <div className="cf-lp-ui-card">
                  <span className="cf-lp-ui-card-title">Physical Movement &amp; Bill Control</span>
                  <div className="cf-lp-ui-line"><span>Godown Staging</span><b>Sorted by Destination Area</b></div>
                  <div className="cf-lp-ui-line"><span>Dispatch Runsheet</span><b>Vehicle + Driver + Challan PDF</b></div>
                  <div className="cf-lp-ui-line"><span>Physical Bill Returns</span><b>Returned vs With Driver Check</b></div>
                  <div className="cf-lp-ui-line"><span>Undelivered Parcels</span><b>Re-queued to Godown</b></div>
                </div>
              </div>
            </div>

            <div className="cf-lp-split-copy">
              <div className="cf-lp-feature-block">
                <h3><Warehouse size={16} /> C. Warehouse &amp; Godown</h3>
                <p>Monitor goods waiting in the godown, filter stock by locality, and prepare printable Loading Lists before loading delivery vehicles.</p>
              </div>
              <div className="cf-lp-feature-block">
                <h3><Truck size={16} /> D. Dispatch Management</h3>
                <p>Create Dispatch Runsheets (DRS) linking drivers, vehicles, and specific bills with automatic To-Pay collection totals.</p>
              </div>
              <div className="cf-lp-feature-block">
                <h3><ClipboardCheck size={16} /> E. Returns &amp; Reconciliation</h3>
                <p>Check in physical bills returned by drivers after every trip, record POD remarks, and ensure undelivered goods return cleanly to godown stock.</p>
              </div>
            </div>
          </div>

          <div className="cf-lp-mod-grid-3">
            <div className="cf-lp-mod-card">
              <div className="cf-lp-mod-icon"><Wallet size={17} /></div>
              <h3>F. Collections &amp; Outstanding</h3>
              <p>Track unpaid and partially paid bills (Baaqi), record cash/UPI/bank receipts, and verify driver cash deposits at the Cashier Desk.</p>
            </div>
            <div className="cf-lp-mod-card">
              <div className="cf-lp-mod-icon"><BarChart3 size={17} /></div>
              <h3>G. Business Analytics</h3>
              <p>Review freight billed vs collected trends, delivery pipeline distribution, aging receivables, and top customer volume in real time.</p>
            </div>
            <div className="cf-lp-mod-card">
              <div className="cf-lp-mod-icon"><ShieldCheck size={17} /></div>
              <h3>H. Staff &amp; Access Management</h3>
              <p>Assign Admin, Booking Clerk, Cashier, and Driver accounts with server-enforced permissions for each operational desk.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Interactive Product Showcase */}
      <section id="showcase" className="cf-lp-section deep">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">PRODUCT SHOWCASE</span>
            <h2>Designed around the way transport businesses work.</h2>
            <p>Explore the core operational workspaces built into CargoFlow.</p>
          </div>

          <div className="cf-lp-showcase-tabs" role="tablist" aria-label="Product workspace views">
            {SHOWCASE_VIEWS.map(v => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={activeShowcase === v.key}
                className={`cf-lp-sc-tab ${activeShowcase === v.key ? 'active' : ''}`}
                onClick={() => setActiveShowcase(v.key)}
              >
                {v.tab}
              </button>
            ))}
          </div>

          <div className="cf-lp-showcase-frame">
            <div className="cf-lp-sc-info">
              <h3>{currentShowcase.title}</h3>
              <p>{currentShowcase.desc}</p>
              <div className="cf-lp-sc-tags">
                {currentShowcase.tags.map(t => <span key={t}>{t}</span>)}
              </div>
              <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                {isAuthenticated ? 'Open Workspace' : 'Sign In to Explore'} <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="cf-lp-ui-window">
              <div className="cf-lp-ui-topbar">
                <span><b>CargoFlow Workspace</b> / {currentShowcase.tab}</span>
                <span className="cf-lp-ui-badge">{liveStats.is_live ? 'LIVE' : 'PREVIEW'}</span>
              </div>
              <div className="cf-lp-ui-body">
                {activeShowcase === 'overview' && (
                  <div className="cf-lp-ui-kpis">
                    <div className="cf-lp-ui-kpi"><small>Total Bookings</small><b>{liveStats.bookings}</b></div>
                    <div className="cf-lp-ui-kpi"><small>Freight Billed</small><b className="blue">{formatMoney(liveStats.total_freight)}</b></div>
                    <div className="cf-lp-ui-kpi"><small>Collected</small><b className="green">{formatMoney(liveStats.collected)}</b></div>
                    <div className="cf-lp-ui-kpi"><small>Outstanding</small><b className="orange">{formatMoney(liveStats.outstanding)}</b></div>
                  </div>
                )}
                {activeShowcase === 'booking' && (
                  <div className="cf-lp-ui-card">
                    <span className="cf-lp-ui-card-title">LR Booking &amp; Bill Preview</span>
                    <div className="cf-lp-ui-line"><span>Booking Party → Sender → Receiver</span><b>Tracked</b></div>
                    <div className="cf-lp-ui-line"><span>Goods Line Items</span><b>Packing · Qty × Rate</b></div>
                    <div className="cf-lp-ui-line"><span>Terms &amp; Payer</span><b>To Pay / Paid / TBB</b></div>
                    <div className="cf-lp-ui-line"><span>Output</span><b>Bill Register + PDF</b></div>
                  </div>
                )}
                {activeShowcase === 'dispatch' && (
                  <div className="cf-lp-ui-card">
                    <span className="cf-lp-ui-card-title">Godown &amp; Runsheet Status</span>
                    <div className="cf-lp-ui-line"><span>Godown Pending Sorting</span><b>{liveStats.in_warehouse} Bills</b></div>
                    <div className="cf-lp-ui-line"><span>Active Linehaul Dispatches</span><b>{liveStats.active_dispatches} Trips</b></div>
                    <div className="cf-lp-ui-line"><span>Physical Bills With Driver</span><b>{liveStats.unreturned_bills} Bills</b></div>
                  </div>
                )}
                {activeShowcase === 'analytics' && (
                  <div className="cf-lp-ui-card">
                    <span className="cf-lp-ui-card-title">Financial &amp; Operational Intelligence</span>
                    <div className="cf-lp-ui-line"><span>Recovery Rate</span><b>{recoveryRate}%</b></div>
                    <div className="cf-lp-ui-line"><span>7-Day Billed vs Collected</span><b>Daily Trend</b></div>
                    <div className="cf-lp-ui-line"><span>Baaqi Aging Windows</span><b>0–7 · 8–15 · 16–30 · 30+</b></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Workflow Section */}
      <section id="solutions" className="cf-lp-section alt">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">OPERATIONAL WORKFLOW</span>
            <h2>From booking to delivery. Stay in control.</h2>
            <p>One connected sequence across your booking counter, godown, dispatch desk, and accounts team.</p>
          </div>

          <div className="cf-lp-workflow-grid">
            {WORKFLOW_STAGES.map(st => (
              <div className="cf-lp-wf-step" key={st.num}>
                <span className="cf-lp-wf-num">STAGE {st.num}</span>
                <h3>{st.title}</h3>
                <p>{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Business Value Section */}
      <section className="cf-lp-section deep">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">OPERATIONAL CLARITY</span>
            <h2>Less operational confusion. More business visibility.</h2>
          </div>

          <div className="cf-lp-value-grid">
            <div className="cf-lp-value-card">
              <CheckCircle2 size={20} />
              <div>
                <h3>Centralized Operations</h3>
                <p>Keep bookings, billing, godown staging, dispatch runsheets, and collections organized in one application.</p>
              </div>
            </div>
            <div className="cf-lp-value-card">
              <Wallet size={20} />
              <div>
                <h3>Better Financial Visibility</h3>
                <p>Understand billed freight amounts, verified cash collections, and pending Baaqi balances without manual registers.</p>
              </div>
            </div>
            <div className="cf-lp-value-card">
              <Truck size={20} />
              <div>
                <h3>Organized Shipment Handling</h3>
                <p>Improve visibility from godown sorting and loading lists through driver dispatch and physical bill return.</p>
              </div>
            </div>
            <div className="cf-lp-value-card">
              <BarChart3 size={20} />
              <div>
                <h3>Informed Decisions</h3>
                <p>Use built-in business reports to monitor recovery rates, aging receivables, and corridor demand.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Analytics Preview Section */}
      <section id="analytics" className="cf-lp-section alt">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">BUILT-IN ANALYTICS</span>
            <h2>Operational &amp; financial visibility for business owners.</h2>
            <p>
              {liveStats.is_live
                ? 'Showing live summary metrics from your CargoFlow workspace alongside module previews.'
                : 'Sample demonstration preview of CargoFlow’s built-in reporting views.'}
            </p>
          </div>

          <div className="cf-lp-analytics-grid">
            <div className="cf-lp-an-card">
              <div className="cf-lp-an-head">
                <b>Freight Billed vs Collected</b>
                <span>{liveStats.is_live ? 'Live Summary' : 'Sample Preview'}</span>
              </div>
              <div className="cf-lp-ui-line"><span>Total Freight Billed</span><b>{formatMoney(liveStats.total_freight)}</b></div>
              <div className="cf-lp-ui-line"><span>Money Collected</span><b style={{ color: 'var(--cf-success)' }}>{formatMoney(liveStats.collected)}</b></div>
              <div className="cf-lp-ui-line"><span>Recovery Rate</span><b>{recoveryRate}%</b></div>
            </div>

            <div className="cf-lp-an-card">
              <div className="cf-lp-an-head">
                <b>Shipment &amp; Return Pipeline</b>
                <span>{liveStats.is_live ? 'Live Summary' : 'Sample Preview'}</span>
              </div>
              <div className="cf-lp-ui-line"><span>In Godown</span><b>{liveStats.in_warehouse} bills</b></div>
              <div className="cf-lp-ui-line"><span>Active Dispatches</span><b>{liveStats.active_dispatches} trips</b></div>
              <div className="cf-lp-ui-line"><span>Physical Bills With Driver</span><b style={{ color: 'var(--cf-brand-orange)' }}>{liveStats.unreturned_bills} bills</b></div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Closing CTA */}
      <section className="cf-lp-cta-section">
        <div className="cf-lp-container">
          <div className="cf-lp-cta-box">
            <div>
              <h2>Bring your transport operations into one workspace.</h2>
              <p>Make bookings, billing, dispatch, collections, and reporting easier to manage with CargoFlow.</p>
            </div>
            <div className="cf-lp-hero-ctas">
              <button type="button" className="cf-lp-cta-lg" onClick={handleOpenWorkspace}>
                Get Started <ArrowUpRight size={16} />
              </button>
              <button type="button" className="cf-lp-cta-sec" onClick={() => setLoginOpen(true)}>
                Login to CargoFlow
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FAQ Accordion */}
      <section id="faq" className="cf-lp-section deep">
        <div className="cf-lp-container">
          <div className="cf-lp-sec-head">
            <span className="cf-lp-eyebrow">FREQUENTLY ASKED QUESTIONS</span>
            <h2>Answers about CargoFlow</h2>
          </div>

          <div className="cf-lp-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="cf-lp-faq-item" key={idx}>
                  <button
                    type="button"
                    className="cf-lp-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 160ms ease',
                        flexShrink: 0
                      }}
                    />
                  </button>
                  {isOpen && <div className="cf-lp-faq-ans">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. Footer */}
      <footer className="cf-lp-footer">
        <div className="cf-lp-container">
          <div className="cf-lp-footer-grid">
            <div className="cf-lp-footer-col">
              <img
                src={resolvedTheme === 'light' ? '/cargoflow-logo.png' : '/cargoflow-logo-sidebar.png'}
                alt="CargoFlow"
                className="cf-lp-brand-img"
                style={{ marginBottom: '10px' }}
              />
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.55, color: 'var(--cf-text-secondary)' }}>
                One platform. Complete control over transport operations.
              </p>
            </div>
            <div className="cf-lp-footer-col">
              <b>Product</b>
              <a href="#product">Capabilities</a>
              <a href="#features">Modules</a>
              <a href="#showcase">Product Showcase</a>
              <a href="#analytics">Analytics</a>
            </div>
            <div className="cf-lp-footer-col">
              <b>Operations</b>
              <a href="#solutions">Booking &amp; Billing</a>
              <a href="#solutions">Warehouse &amp; Dispatch</a>
              <a href="#solutions">Returns &amp; Collections</a>
              <a href="#faq">FAQ</a>
            </div>
            <div className="cf-lp-footer-col">
              <b>Workspace</b>
              <button type="button" onClick={handleOpenWorkspace}>
                {isAuthenticated ? 'Open Workspace' : 'Get Started'}
              </button>
              <button type="button" onClick={() => setLoginOpen(true)}>Login to CargoFlow</button>
            </div>
          </div>

          <div className="cf-lp-footer-bottom">
            <span>© {new Date().getFullYear()} CargoFlow · Transport Operations Management Software</span>
            <span>Obsidian Graphite &amp; Porcelain Slate</span>
          </div>
        </div>
      </footer>

      {/* Multi-Role Staff Login Modal (Preserving Existing Auth Flow) */}
      {loginOpen && (
        <div className="cf-lp-modal-overlay" onClick={() => setLoginOpen(false)}>
          <div className="cf-lp-login-modal" onClick={e => e.stopPropagation()}>
            <div className="lp-lm-head">
              <div>
                <div className="lp-lm-title" style={{ color: 'var(--cf-text-primary)' }}>
                  <Lock size={16} style={{ color: 'var(--cf-brand-orange)' }} /> Sign in to CargoFlow
                </div>
                <p style={{ color: 'var(--cf-text-secondary)' }}>Use your staff account credentials or pick a role below to test.</p>
              </div>
              <button className="modal-close" onClick={() => setLoginOpen(false)}><X size={18} /></button>
            </div>

            <div className="lp-quick-role-pills">
              {QUICK_ACCOUNTS.map(acc => (
                <button
                  type="button"
                  key={acc.label}
                  className={`lp-qr-btn ${email === acc.email ? 'active' : ''}`}
                  style={{
                    background: email === acc.email ? 'var(--cf-brand-orange)' : 'var(--cf-surface-secondary)',
                    color: email === acc.email ? 'var(--cf-text-on-accent)' : 'var(--cf-text-secondary)',
                    borderColor: email === acc.email ? 'var(--cf-brand-orange)' : 'var(--cf-border-default)'
                  }}
                  onClick={() => { setEmail(acc.email); setPassword(acc.pass); setAuthError(''); }}
                >
                  {acc.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleLoginSubmit} className="lp-lm-form">
              {authError && <div className="lp-lm-err">{authError}</div>}
              <label style={{ color: 'var(--cf-text-secondary)' }}>
                Staff Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter staff email"
                  style={{
                    background: 'var(--cf-surface-secondary)',
                    borderColor: 'var(--cf-border-default)',
                    color: 'var(--cf-text-primary)'
                  }}
                />
              </label>
              <label style={{ color: 'var(--cf-text-secondary)' }}>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter password"
                  style={{
                    background: 'var(--cf-surface-secondary)',
                    borderColor: 'var(--cf-border-default)',
                    color: 'var(--cf-text-primary)'
                  }}
                />
              </label>
              <button type="submit" className="cf-lp-cta-lg" style={{ width: '100%', justifyContent: 'center', marginTop: '6px' }} disabled={authLoading}>
                {authLoading ? 'Signing in...' : 'Sign In & Open Workspace'} <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
