import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, CheckCircle2, ClipboardCheck, ShieldCheck,
  Truck, Warehouse, Wallet, PackagePlus, Lock, Mail, Phone, MapPin, X
} from 'lucide-react';

interface LandingPageProps {
  apiBase: string;
  onLoginSuccess: (token: string, user: any) => void;
  isAuthenticated: boolean;
  onEnterApp: () => void;
}

const WORKFLOW_STAGES = [
  {
    id: '01',
    key: 'booking',
    title: 'Counter Booking & LR',
    role: 'Booking Clerk',
    doc: 'Two-Copy Lorry Receipt (PDF)',
    summary: 'Separate Booking Customer, Sender, Receiver, and Payer with cascading State → District → Place routing and exact item-by-item freight calculation.',
    points: [
      'Register parties with or without mobile/email via auto CUS-ID',
      'Multi-goods line items with live Qty × Rate = Amount sync',
      'Optional labour & delivery charges (exact ₹0 when omitted)'
    ]
  },
  {
    id: '02',
    key: 'godown',
    title: 'Godown & Area Sorting',
    role: 'Booking Clerk / Supervisor',
    doc: 'Printable Loading List',
    summary: 'Group incoming parcels by destination locality, verify dispatch-ready stock, and prepare vehicle loading lists without paper confusion.',
    points: [
      'Filter godown stock by district & delivery place',
      'Select multiple bills and inspect package counts & freight',
      'Generate printable Loading List before vehicle departure'
    ]
  },
  {
    id: '03',
    key: 'dispatch',
    title: 'Linehaul Dispatch (DRS)',
    role: 'Booking Clerk / Driver',
    doc: 'Driver Delivery Challan PDF',
    summary: 'Assign registered vehicle and driver, record the exact physical bills handed over, and issue a signed Trip Challan.',
    points: [
      'Exact bill-to-driver handover tracking per runsheet',
      'Automatic To-Pay cash collection totals on challan',
      'Drivers log in to view only their trips and challans'
    ]
  },
  {
    id: '04',
    key: 'returns',
    title: 'Physical Bill Returns',
    role: 'Office Return Desk',
    doc: 'Dispatch Return Reconciliation',
    summary: 'Drivers return ALL physical bills back to the office after every trip—delivered, unpaid credit (TBB), or undelivered goods returning to godown.',
    points: [
      'Track Total Handed vs Returned vs Pending per dispatch',
      'Undelivered shipments automatically re-enter godown queue',
      'Record signed POD remarks and cash collected by driver'
    ]
  },
  {
    id: '05',
    key: 'cashier',
    title: 'Cashier Drawer & Baaqi',
    role: 'Cashier / Admin',
    doc: 'Official Money Receipt PDF',
    summary: 'Cashiers count and verify driver cash deposits into the drawer, track aging Baaqi receivables, and issue stamped payment receipts.',
    points: [
      'Strict role separation: only Cashiers & Admins verify drawer cash',
      '0–7, 8–15, 16–30, and 30+ day overdue aging analytics',
      'Instant receipt PDF with remaining balance calculation'
    ]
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
  onEnterApp
}: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [activeStage, setActiveStage] = useState(WORKFLOW_STAGES[0]);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [liveStats, setLiveStats] = useState<{
    active_dispatches: number;
    pending_deliveries: number;
    outstanding: number;
    is_live: boolean;
  }>({
    active_dispatches: 12,
    pending_deliveries: 28,
    outstanding: 148500,
    is_live: false
  });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    fetch(`${apiBase}/reports/summary`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && typeof d.bookings === 'number') {
          setLiveStats({
            active_dispatches: d.active_dispatches ?? 0,
            pending_deliveries: (d.in_warehouse_bills ?? 0) + (d.dispatched_bills ?? 0),
            outstanding: Number(d.outstanding ?? 0),
            is_live: true
          });
        }
      })
      .catch(() => {});
  }, [apiBase]);

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

  const handleAccessDashboard = () => {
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

  return (
    <div className="lp-root">
      {/* Minimal Architectural Navigation */}
      <header className={`lp-nav ${scrolled ? 'lp-nav-solid' : ''}`}>
        <div className="lp-nav-inner">
          <a href="#top" className="lp-brand">
            <img src="/cargoflow-logo-sidebar.png" alt="CargoFlow" className="lp-brand-img" />
          </a>

          <nav className="lp-links">
            <a href="#workflow">Operations</a>
            <a href="#corridors">Corridors</a>
            <a href="#roles">Access Roles</a>
            <a href="#contact">Contact</a>
          </nav>

          <div className="lp-nav-actions">
            {isAuthenticated ? (
              <button className="lp-btn-primary" onClick={onEnterApp}>
                Open Control Center <ArrowUpRight size={15} />
              </button>
            ) : (
              <>
                <button className="lp-btn-ghost" onClick={() => setLoginOpen(true)}>
                  Staff Login
                </button>
                <button className="lp-btn-primary" onClick={handleAccessDashboard}>
                  Access Dashboard <ArrowUpRight size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Editorial Full-Bleed Hero */}
      <section id="top" className="lp-hero lp-hero-editorial">
        <div className="lp-hero-bg-glow" />
        <img src="/hero-truck.jpg" alt="CargoFlow Freight Fleet" className="lp-hero-truck-img" />
        <div className="lp-hero-vignette" />

        <div className="lp-hero-grid-shell">
          <div className="lp-hero-left">
            <div className="lp-mono-kicker">CARGOFLOW LOGISTICS OS · INDIA FREIGHT NETWORK</div>
            <h1 className="lp-hero-title lp-hero-title-left">
              Every Shipment.<br />
              Every Route.<br />
              Under Control.
            </h1>
            <p className="lp-hero-sub lp-hero-sub-left">
              Built for transport booking counters, godown supervisors, linehaul drivers, and cashiers—tracking every LR bill from booking to physical bill return and drawer verification.
            </p>
            <div className="lp-hero-ctas lp-ctas-left">
              <a href="#workflow" className="lp-btn-hero-primary">
                Explore Operations <ArrowRight size={16} />
              </a>
              <button className="lp-btn-hero-secondary" onClick={handleAccessDashboard}>
                Staff Sign In
              </button>
            </div>
          </div>

          {/* Right Architectural Telemetry Ledger */}
          <div className="lp-telemetry-rack">
            <div className="lp-tr-header">
              <span>DISPATCH TELEMETRY</span>
              <span className="lp-fp-tag">{liveStats.is_live ? 'LIVE DB' : 'PREVIEW'}</span>
            </div>
            <div className="lp-tr-metric">
              <div>
                <small>ACTIVE RUNSHEETS</small>
                <strong>{liveStats.active_dispatches}</strong>
              </div>
              <Truck size={18} />
            </div>
            <div className="lp-tr-metric">
              <div>
                <small>PARCELS IN TRANSIT / GODOWN</small>
                <strong>{liveStats.pending_deliveries}</strong>
              </div>
              <Warehouse size={18} />
            </div>
            <div className="lp-tr-metric">
              <div>
                <small>OUTSTANDING RECEIVABLES</small>
                <strong>{formatMoney(liveStats.outstanding)}</strong>
              </div>
              <Wallet size={18} />
            </div>
            <div className="lp-tr-corridors">
              <span>MUM → PATNA</span>
              <span>DEL → GAYA</span>
              <span>BHI → MUZ</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 5-Stage Operations Explorer (Not Generic Cards) */}
      <section id="workflow" className="lp-section lp-light">
        <div className="lp-container">
          <div className="lp-sec-head-left">
            <span className="lp-eyebrow">END-TO-END TRANSPORT ARCHITECTURE</span>
            <h2>Inspect Each Operational Desk</h2>
            <p>Select a stage below to see the exact workflow, document generated, and staff permission boundary.</p>
          </div>

          <div className="lp-explorer-grid">
            <div className="lp-explorer-tabs">
              {WORKFLOW_STAGES.map(st => (
                <button
                  key={st.id}
                  type="button"
                  className={`lp-exp-tab ${activeStage.id === st.id ? 'active' : ''}`}
                  onClick={() => setActiveStage(st)}
                >
                  <span className="lp-exp-num">{st.id}</span>
                  <div>
                    <b>{st.title}</b>
                    <small>{st.role}</small>
                  </div>
                  <ArrowRight size={15} className="lp-exp-arrow" />
                </button>
              ))}
            </div>

            <div className="lp-explorer-detail">
              <div className="lp-ed-top">
                <span className="lp-jc-badge">Stage {activeStage.id} · {activeStage.role}</span>
                <span className="lp-ed-doc">{activeStage.doc}</span>
              </div>
              <h3>{activeStage.title}</h3>
              <p>{activeStage.summary}</p>
              <ul className="lp-check-list">
                {activeStage.points.map((pt, i) => (
                  <li key={i}><CheckCircle2 size={16} /> {pt}</li>
                ))}
              </ul>
              <div className="lp-ed-footer">
                <button type="button" className="lp-btn-hero-primary" onClick={handleAccessDashboard}>
                  Open {activeStage.title} <ArrowUpRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cascading State -> District -> Place Corridors */}
      <section id="corridors" className="lp-section lp-white">
        <div className="lp-container lp-split">
          <div className="lp-split-text">
            <span className="lp-eyebrow">SMART ROUTE &amp; ADDRESS DIRECTORY</span>
            <h2>State → District → Place Routing That Learns As You Book</h2>
            <p>
              Select a state such as <b>Bihar</b> to immediately filter its districts (Patna, Gaya, Muzaffarpur, Bhagalpur, Darbhanga, Purnia) and local delivery hubs. Need a new town or market? Type it once and CargoFlow saves it automatically for every future booking.
            </p>
            <div className="lp-corridor-pills">
              <span>Bihar · 11 Districts</span>
              <span>Maharashtra · Mumbai / Thane / Pune</span>
              <span>Delhi NCR</span>
              <span>Uttar Pradesh</span>
              <span>Jharkhand</span>
              <span>West Bengal</span>
              <span>Gujarat</span>
            </div>
          </div>

          <div className="lp-journey-card">
            <div className="lp-jc-header">
              <span>Cascading Location Lookup</span>
              <span className="lp-jc-badge">Auto-Saved</span>
            </div>
            <div className="lp-jc-step"><b>1. State</b><span>Bihar, Maharashtra, Delhi, UP, Jharkhand...</span></div>
            <div className="lp-jc-step"><b>2. District (Filtered by State)</b><span>e.g. Patna, Gaya, Muzaffarpur, Begusarai</span></div>
            <div className="lp-jc-step"><b>3. Delivery Place / Hub</b><span>e.g. Kankarbagh, Danapur, Bihta (or type new)</span></div>
          </div>
        </div>
      </section>

      {/* Role-Based Access Control Section */}
      <section id="roles" className="lp-section lp-dark">
        <div className="lp-container">
          <div className="lp-sec-head lp-sec-dark">
            <span className="lp-eyebrow lp-eyebrow-cyan">ROLE-BASED ACCOUNT SECURITY</span>
            <h2>Every Staff Member Sees Only What They Should</h2>
            <p>Real server-enforced permissions keep financial verification, bookings, and driver dispatches strictly separated.</p>
          </div>

          <div className="lp-roles-grid">
            <div className="lp-role-box">
              <ShieldCheck size={20} />
              <b>Admin / Owner</b>
              <span>Full operational control, reports, aging analytics, and staff account management.</span>
            </div>
            <div className="lp-role-box">
              <PackagePlus size={20} />
              <b>Booking Clerk</b>
              <span>Customer registration, LR bookings, godown sorting, vehicle dispatch, and bill returns.</span>
            </div>
            <div className="lp-role-box">
              <Wallet size={20} />
              <b>Cashier / Accounts</b>
              <span>Pending Baaqi collections, driver cash verification into drawer, and receipt PDFs.</span>
            </div>
            <div className="lp-role-box">
              <Truck size={20} />
              <b>Driver / Field Staff</b>
              <span>Read-only access to assigned dispatch trips, challans, and bill return statuses.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <section id="contact" className="lp-final-cta">
        <div className="lp-container lp-cta-inner">
          <div>
            <span className="lp-eyebrow lp-eyebrow-cyan">CARGOFLOW TRANSPORT OPERATIONS</span>
            <h2>Sign In With Your Staff Account</h2>
            <p>Access the live booking counter, godown staging, or cashier verification desk.</p>
          </div>
          <button className="lp-btn-hero-primary" onClick={handleAccessDashboard}>
            Staff Login <ArrowUpRight size={16} />
          </button>
        </div>

        <footer className="lp-footer">
          <div className="lp-container lp-footer-grid">
            <div>
              <img src="/cargoflow-logo-sidebar.png" alt="CargoFlow" className="lp-footer-logo" />
              <p className="lp-footer-desc">
                Connected transport booking, godown staging, dispatch runsheets, physical bill returns, and cashier settlement.
              </p>
            </div>
            <div>
              <b>Navigation</b>
              <a href="#workflow">Operations Explorer</a>
              <a href="#corridors">State &amp; District Corridors</a>
              <a href="#roles">Account Roles</a>
              <button type="button" onClick={handleAccessDashboard}>Staff Login</button>
            </div>
            <div>
              <b>Operations Desk</b>
              <span><Phone size={13} /> +91 98000 12345</span>
              <span><Mail size={13} /> support@cargoflow.local</span>
              <span><MapPin size={13} /> Transport Nagar Logistics Hub</span>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>© {new Date().getFullYear()} CargoFlow Transport Operations Management</span>
            <span>Role-Protected Workspace</span>
          </div>
        </footer>
      </section>

      {/* Multi-Role Staff Login Modal */}
      {loginOpen && (
        <div className="lp-modal-overlay" onClick={() => setLoginOpen(false)}>
          <div className="lp-login-modal" onClick={e => e.stopPropagation()}>
            <div className="lp-lm-head">
              <div>
                <div className="lp-lm-title"><Lock size={16} /> Sign in to CargoFlow</div>
                <p>Use your staff account credentials or pick a role below to test.</p>
              </div>
              <button className="modal-close" onClick={() => setLoginOpen(false)}><X size={18} /></button>
            </div>

            <div className="lp-quick-role-pills">
              {QUICK_ACCOUNTS.map(acc => (
                <button
                  type="button"
                  key={acc.label}
                  className={`lp-qr-btn ${email === acc.email ? 'active' : ''}`}
                  onClick={() => { setEmail(acc.email); setPassword(acc.pass); setAuthError(''); }}
                >
                  {acc.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleLoginSubmit} className="lp-lm-form">
              {authError && <div className="lp-lm-err">{authError}</div>}
              <label>
                Staff Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter staff email"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </label>
              <button type="submit" className="lp-btn-hero-primary lp-lm-submit" disabled={authLoading}>
                {authLoading ? 'Signing in...' : 'Sign In & Open Workspace'} <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
