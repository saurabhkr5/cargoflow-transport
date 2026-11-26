import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, CheckCircle2, ClipboardCheck, ShieldCheck,
  Truck, Warehouse, Wallet, ReceiptText, PackagePlus, Lock, Mail, Phone, MapPin, X
} from 'lucide-react';

interface LandingPageProps {
  apiBase: string;
  onLoginSuccess: (token: string, user: any) => void;
  isAuthenticated: boolean;
  onEnterApp: () => void;
}

export default function LandingPage({
  apiBase,
  onLoginSuccess,
  isAuthenticated,
  onEnterApp
}: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('admin@cargoflow.com');
  const [password, setPassword] = useState('admin123');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Optional live summary for floating hero panels (falls back to clearly labeled illustrative preview if unreachable)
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
      {/* 1. Minimal Transparent Sticky Navigation */}
      <header className={`lp-nav ${scrolled ? 'lp-nav-solid' : ''}`}>
        <div className="lp-nav-inner">
          <a href="#top" className="lp-brand">
            <img src="/cargoflow-logo-sidebar.png" alt="CargoFlow" className="lp-brand-img" />
          </a>

          <nav className="lp-links">
            <a href="#platform">Platform</a>
            <a href="#operations">Operations</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>

          <div className="lp-nav-actions">
            {isAuthenticated ? (
              <button className="lp-btn-primary" onClick={onEnterApp}>
                Access Dashboard <ArrowUpRight size={15} />
              </button>
            ) : (
              <>
                <button className="lp-btn-ghost" onClick={() => setLoginOpen(true)}>
                  Login
                </button>
                <button className="lp-btn-primary" onClick={handleAccessDashboard}>
                  Access Dashboard <ArrowUpRight size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Full-Width Cinematic Hero Section */}
      <section id="top" className="lp-hero">
        <div className="lp-hero-bg-glow" />
        <img
          src="/hero-truck.jpg"
          alt="CargoFlow Heavy Freight Fleet"
          className="lp-hero-truck-img"
        />
        <div className="lp-hero-vignette" />

        <div className="lp-hero-content">
          <div className="lp-hero-badge">
            <span className="lp-dot" /> Connected Transport Operations Platform
          </div>
          <h1 className="lp-hero-title">
            Every Shipment.<br />
            Every Route.<br />
            Under Control.
          </h1>
          <p className="lp-hero-sub">
            Manage bookings, warehouse operations, dispatch, delivery reconciliation and collections through one connected transport management platform.
          </p>
          <div className="lp-hero-ctas">
            <a href="#platform" className="lp-btn-hero-primary">
              Explore CargoFlow <ArrowRight size={16} />
            </a>
            <button className="lp-btn-hero-secondary" onClick={handleAccessDashboard}>
              Access Dashboard
            </button>
          </div>
        </div>

        {/* 3. Subtle Floating Translucent Operational Panels */}
        <div className="lp-float-stage">
          <div className="lp-float-panel lp-float-left">
            <div className="lp-fp-head">
              <span className="lp-fp-icon"><Truck size={14} /></span>
              <span>Active Dispatches</span>
              <span className="lp-fp-tag">{liveStats.is_live ? 'Live' : 'Sample'}</span>
            </div>
            <div className="lp-fp-val">{liveStats.active_dispatches} Trips</div>
            <div className="lp-fp-rows">
              <div><CheckCircle2 size={12} /> Vehicles assigned &amp; manifested</div>
              <div><CheckCircle2 size={12} /> Printable driver challans</div>
            </div>
          </div>

          <div className="lp-float-pill lp-float-center">
            <span className="lp-pill-dot" />
            <span>Pending Deliveries: <b>{liveStats.pending_deliveries}</b></span>
          </div>

          <div className="lp-float-panel lp-float-right">
            <div className="lp-fp-head">
              <span className="lp-fp-icon"><Wallet size={14} /></span>
              <span>Outstanding Collections</span>
              <span className="lp-fp-tag">{liveStats.is_live ? 'Live' : 'Sample'}</span>
            </div>
            <div className="lp-fp-val">{formatMoney(liveStats.outstanding)}</div>
            <div className="lp-fp-meta">
              <span>Cashier Verification</span>
              <b>Tracked to Receipt</b>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Operational Workflow (Warm White) */}
      <section id="platform" className="lp-section lp-light">
        <div className="lp-container">
          <div className="lp-sec-head">
            <span className="lp-eyebrow">OPERATIONAL WORKFLOW</span>
            <h2>One Connected Flow From Booking Counter to Cashier Drawer</h2>
            <p>Replace scattered paper registers and disconnected spreadsheets with a structured five-stage transport workflow.</p>
          </div>

          <div className="lp-workflow-grid">
            {[
              { step: '01', icon: PackagePlus, title: 'LR Booking', desc: 'Separate booking customer, sender, receiver & payer with multi-goods auto-calculation and instant PDF.' },
              { step: '02', icon: Warehouse, title: 'Godown Staging', desc: 'Area-wise parcel sorting, multi-bill selection, dispatch-ready tracking, and printable loading lists.' },
              { step: '03', icon: Truck, title: 'Vehicle Dispatch', desc: 'Assign vehicle, driver, and route area. Record exact bills handed over and generate Trip Challans.' },
              { step: '04', icon: ClipboardCheck, title: 'Bill Returns', desc: 'Drivers return ALL physical bills to office—delivered, unpaid credit, or undelivered goods back to godown.' },
              { step: '05', icon: Wallet, title: 'Cash Settlement', desc: 'Track outstanding Baaqi, verify driver cash deposits into the cashier drawer, and issue official receipts.' }
            ].map(w => (
              <div className="lp-wf-card" key={w.step}>
                <div className="lp-wf-top">
                  <span className="lp-wf-step">{w.step}</span>
                  <div className="lp-wf-icon"><w.icon size={18} /></div>
                </div>
                <h3>{w.title}</h3>
                <p>{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Booking to Delivery Journey (Pure White) */}
      <section id="operations" className="lp-section lp-white">
        <div className="lp-container lp-split">
          <div className="lp-split-text">
            <span className="lp-eyebrow">BOOKING TO DELIVERY</span>
            <h2>Built for Real Transport Counters, Not Generic Forms</h2>
            <p>
              CargoFlow keeps Booking Customer, Sender, Receiver, and Payer distinct—just like real fleet and parcel booking offices operate.
            </p>
            <ul className="lp-check-list">
              <li><CheckCircle2 size={16} /> Register customers with or without mobile/email using auto-generated CUS IDs</li>
              <li><CheckCircle2 size={16} /> Store multiple delivery addresses per party and reuse saved goods rates</li>
              <li><CheckCircle2 size={16} /> Synchronized Qty × Rate = Amount calculation with optional weight</li>
              <li><CheckCircle2 size={16} /> Preview bills before saving and download branded two-copy LR PDFs</li>
            </ul>
          </div>

          <div className="lp-journey-card">
            <div className="lp-jc-header">
              <span>LR Booking Architecture</span>
              <span className="lp-jc-badge">4 Clear Sections</span>
            </div>
            <div className="lp-jc-step"><b>1. Booking Account &amp; Sender</b><span>Autocomplete by name, mobile, email, or CUS code</span></div>
            <div className="lp-jc-step"><b>2. Receiver &amp; Delivery Area</b><span>Saved address chips + area-wise routing tags</span></div>
            <div className="lp-jc-step"><b>3. Multi-Goods Line Items</b><span>Bidirectional Qty × Rate = Amount sync</span></div>
            <div className="lp-jc-step"><b>4. Freight, Terms &amp; Payer</b><span>To Pay / Paid / Monthly TBB + instant PDF</span></div>
          </div>
        </div>
      </section>

      {/* 6. Product Control Center Preview (Deep Navy Dark Contrast) */}
      <section className="lp-section lp-dark">
        <div className="lp-container">
          <div className="lp-sec-head lp-sec-dark">
            <span className="lp-eyebrow lp-eyebrow-cyan">OPERATIONS CONTROL CENTER</span>
            <h2>Complete Visibility Across Every Branch Desk</h2>
            <p>Real-time counts from your live bookings, warehouse staging, driver runsheets, and cashier ledger.</p>
          </div>

          <div className="lp-preview-shell">
            <div className="lp-preview-sidebar">
              <img src="/cargoflow-logo-sidebar.png" alt="CargoFlow" className="lp-preview-logo" />
              <div className="lp-preview-nav-item active">Overview</div>
              <div className="lp-preview-nav-item">Customers</div>
              <div className="lp-preview-nav-item">New Booking</div>
              <div className="lp-preview-nav-item">Bill Register</div>
              <div className="lp-preview-nav-item">Warehouse</div>
              <div className="lp-preview-nav-item">Dispatch</div>
              <div className="lp-preview-nav-item">Bill Returns &amp; Reconciliation</div>
              <div className="lp-preview-nav-item">Cashier Desk</div>
              <div className="lp-preview-nav-item">Reports</div>
            </div>
            <div className="lp-preview-main">
              <div className="lp-preview-kpis">
                <div className="lp-pk-card"><small>Total Bookings</small><b>Bookings &amp; Parties</b></div>
                <div className="lp-pk-card"><small>Freight Billed</small><b>Gross LR Revenue</b></div>
                <div className="lp-pk-card"><small>Money Collected</small><b>Cash, UPI &amp; Bank</b></div>
                <div className="lp-pk-card"><small>Outstanding</small><b>Pending Baaqi</b></div>
              </div>
              <div className="lp-preview-modules">
                <div className="lp-pm-box">
                  <ReceiptText size={16} />
                  <div>
                    <b>Bill Register &amp; Lifecycle View</b>
                    <span>Search by bill no, mobile, area, or date and inspect booking, dispatch, return &amp; payment history.</span>
                  </div>
                </div>
                <div className="lp-pm-box">
                  <ShieldCheck size={16} />
                  <div>
                    <b>Aging &amp; Route Insights</b>
                    <span>Track 0–7, 8–15, 16–30, and 30+ day overdue receivables alongside area-wise recovery charts.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Dispatch & Bill Reconciliation + Cash Settlement (Light Grey / White) */}
      <section className="lp-section lp-light">
        <div className="lp-container lp-two-cards">
          <div className="lp-feature-card">
            <span className="lp-eyebrow">DISPATCH &amp; RECONCILIATION</span>
            <h3>Every Physical Bill Accounted For</h3>
            <p>
              Drivers return <b>all</b> physical bills to the office after every trip—whether delivered and paid, delivered on credit, or undelivered goods returning to godown.
            </p>
            <div className="lp-mini-metrics">
              <div><b>Dispatch Summary</b><span>Total handed vs returned vs pending</span></div>
              <div><b>Auto Re-staging</b><span>Undelivered cargo returns to godown queue</span></div>
            </div>
          </div>

          <div className="lp-feature-card">
            <span className="lp-eyebrow">OUTSTANDING &amp; CASH SETTLEMENT</span>
            <h3>Zero Leakage From Driver Handover to Cashier</h3>
            <p>
              Record cash or UPI collected at delivery, verify driver cash deposits into the office drawer, and print branded payment receipts with remaining balance.
            </p>
            <div className="lp-mini-metrics">
              <div><b>Cashier Verification</b><span>Pending driver cash tracked until counted</span></div>
              <div><b>Branded Receipts</b><span>Instant PDF receipts with Baaqi balance</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. About, Contact & Final CTA (Dark Teal-Navy Footer) */}
      <section id="about" className="lp-final-cta">
        <div className="lp-container lp-cta-inner">
          <div>
            <span className="lp-eyebrow lp-eyebrow-cyan">BUILT FOR MODERN FLEET &amp; PARCEL OPERATORS</span>
            <h2>Ready to Bring Every Shipment Under Control?</h2>
            <p>Sign in to open your live CargoFlow Operations Control Center.</p>
          </div>
          <div className="lp-hero-ctas">
            <button className="lp-btn-hero-primary" onClick={handleAccessDashboard}>
              Access Dashboard <ArrowUpRight size={16} />
            </button>
          </div>
        </div>

        <footer id="contact" className="lp-footer">
          <div className="lp-container lp-footer-grid">
            <div>
              <img src="/cargoflow-logo-sidebar.png" alt="CargoFlow" className="lp-footer-logo" />
              <p className="lp-footer-desc">
                Connected Transport Operations Management for LR booking, godown staging, dispatch runsheets, bill returns, and cashier settlement.
              </p>
            </div>
            <div>
              <b>Platform</b>
              <a href="#platform">Operational Workflow</a>
              <a href="#operations">Booking to Delivery</a>
              <button type="button" onClick={handleAccessDashboard}>Operations Dashboard</button>
            </div>
            <div>
              <b>Contact</b>
              <span><Phone size={13} /> +91 98000 12345</span>
              <span><Mail size={13} /> support@cargoflow.local</span>
              <span><MapPin size={13} /> Logistics Hub, Mumbai</span>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>© {new Date().getFullYear()} CargoFlow Transport Operations Management</span>
            <span>All systems operational</span>
          </div>
        </footer>
      </section>

      {/* Login Modal */}
      {loginOpen && (
        <div className="lp-modal-overlay" onClick={() => setLoginOpen(false)}>
          <div className="lp-login-modal" onClick={e => e.stopPropagation()}>
            <div className="lp-lm-head">
              <div>
                <div className="lp-lm-title"><Lock size={16} /> Sign in to CargoFlow</div>
                <p>Enter your operator credentials to access the control center.</p>
              </div>
              <button className="modal-close" onClick={() => setLoginOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleLoginSubmit} className="lp-lm-form">
              {authError && <div className="lp-lm-err">{authError}</div>}
              <label>
                Work Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="admin@cargoflow.com"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </label>
              <div className="lp-lm-hint">
                Default Admin: <code>admin@cargoflow.com</code> / <code>admin123</code>
              </div>
              <button type="submit" className="lp-btn-hero-primary lp-lm-submit" disabled={authLoading}>
                {authLoading ? 'Signing in...' : 'Sign In & Open Dashboard'} <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
