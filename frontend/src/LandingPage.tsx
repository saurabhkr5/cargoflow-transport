import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sun,
  X
} from 'lucide-react';
import FeatureIcon, { FeatureIconName } from './components/FeatureIcon';

type ThemeMode = 'dark' | 'light' | 'system';

interface TrackingTimelineStep {
  key: string;
  label: string;
  description: string;
  status: 'completed' | 'current' | 'pending' | 'exception';
  timestamp: string | null;
}

interface TrackingResult {
  bill_number: string;
  current_status: string;
  status_category: 'warehouse' | 'dispatched' | 'delivered' | 'returned';
  booking_date: string | null;
  destination: string | null;
  last_updated: string | null;
  timeline: TrackingTimelineStep[];
}

interface LandingPageProps {
  apiBase: string;
  onLoginSuccess: (token: string, user: any) => void;
  isAuthenticated: boolean;
  onEnterApp: () => void;
  themeMode?: ThemeMode;
  resolvedTheme?: 'dark' | 'light';
  onThemeChange?: (mode: ThemeMode) => void;
}

const SERVICE_CAPABILITIES: Array<{
  num: string;
  icon: FeatureIconName;
  title: string;
  desc: string;
}> = [
  {
    num: '01',
    icon: 'booking-billing',
    title: 'Booking & Billing',
    desc: 'Create multi-goods counter bookings with separate Booking Party, Sender, Receiver, and Payer tracking, cascading destination routing, live Qty × Rate calculation, and two-copy LR PDF generation.'
  },
  {
    num: '02',
    icon: 'warehouse',
    title: 'Warehouse / Godown Management',
    desc: 'Organize booked parcels in the godown queue by delivery locality and destination area, and generate printable Loading Lists before vehicles are loaded.'
  },
  {
    num: '03',
    icon: 'customer-management',
    title: 'Customer Management',
    desc: 'Maintain party profiles with internal CUS-IDs, duplicate checks, optional GST/contact records, credit limits, and saved delivery addresses.'
  },
  {
    num: '04',
    icon: 'dispatch',
    title: 'Dispatch Management',
    desc: 'Assign vehicles, drivers, and staged shipments to Dispatch Runsheets (DRS) and track physical bill handovers per trip.'
  },
  {
    num: '05',
    icon: 'bill-reconciliation',
    title: 'Bill Returns & Reconciliation',
    desc: 'Check in returned physical bills from drivers, record POD remarks, and flag undelivered returns back into operations.'
  },
  {
    num: '06',
    icon: 'outstanding-balance',
    title: 'Outstanding Balance Management',
    desc: 'Monitor unpaid and partially paid Baaqi bills with 0–7, 8–15, 16–30, and 30+ day aging windows.'
  },
  {
    num: '07',
    icon: 'cashier-collections',
    title: 'Cashier & Collections',
    desc: 'Verify driver cash deposits at the Cashier Desk, record payment modes, and issue clean payment receipts.'
  },
  {
    num: '08',
    icon: 'reports-analytics',
    title: 'Business Reports & Analytics',
    desc: 'Review freight billed vs collected trends, recovery rates, pipeline distribution, and top customer corridors.'
  }
];

const CAPABILITY_VIEWS = [
  {
    key: 'overview',
    tab: 'Overview Dashboard',
    title: 'Transport Operations Command Center',
    desc: 'View total bookings, freight billed, verified collections, pending Baaqi, godown staging, and active dispatches in one structured overview.',
    tags: ['Financial KPIs', 'Live Pipeline Stages', 'Recent Bills Register', 'Role-Based Access']
  },
  {
    key: 'booking',
    tab: 'Booking & Billing',
    title: 'Multi-Goods Counter Booking & LR PDF',
    desc: 'Capture itemized goods with packing details, labour and door-delivery charges, payment terms (To Pay, Paid, Monthly Account), and instant bill previews.',
    tags: ['CUS-ID Lookup', 'Itemized Goods Table', 'Bill Preview', 'LR PDF Export']
  },
  {
    key: 'dispatch',
    tab: 'Warehouse & Dispatch',
    title: 'Godown Sorting, Loading Lists & DRS',
    desc: 'Group pending godown stock by delivery locality, print Loading Lists, and assign drivers and vehicles on Dispatch Runsheets.',
    tags: ['Area Grouping', 'Loading List Print', 'Driver Trip Challan', 'Bill Return Check-In']
  },
  {
    key: 'analytics',
    tab: 'Reports & Analytics',
    title: 'Recovery, Aging & Corridor Reporting',
    desc: 'Track 7-day billed vs collected performance, shipment pipeline distribution, Baaqi aging buckets, and payment mode breakdowns.',
    tags: ['7-Day Trend', 'Baaqi Aging Buckets', 'Payment Modes', 'Top Customers']
  }
] as const;

const WORKFLOW_STEPS = [
  { num: '01', title: 'Booking', desc: 'Record party details, destination routing, and itemized goods.' },
  { num: '02', title: 'Billing', desc: 'Calculate freight charges and issue a numbered LR bill.' },
  { num: '03', title: 'Warehouse', desc: 'Sort incoming parcels by delivery area and print loading lists.' },
  { num: '04', title: 'Dispatch', desc: 'Assign vehicle, driver, and physical bills on a runsheet.' },
  { num: '05', title: 'Reconciliation', desc: 'Check in returned physical bills, PODs, and undelivered items.' },
  { num: '06', title: 'Collections', desc: 'Verify cash deposits at the Cashier Desk and track Baaqi.' }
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCapability, setActiveCapability] = useState<(typeof CAPABILITY_VIEWS)[number]['key']>('overview');
  const [activeWorkflowStep, setActiveWorkflowStep] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [trackInput, setTrackInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<TrackingResult | null>(null);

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
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      return;
    }

    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;

    root.classList.add('cf-reveal-ready');

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 24px 0px' }
    );

    targets.forEach(el => observer.observe(el));

    return () => {
      observer.disconnect();
      root.classList.remove('cf-reveal-ready');
    };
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

  const formatDate = (iso: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (iso: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const performTrackingLookup = async (rawBill: string) => {
    const trimmed = rawBill.trim();
    if (!trimmed) {
      setTrackResult(null);
      setTrackError('Please enter your transport bill number.');
      return;
    }

    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);

    try {
      const url = `${apiBase}/public/track?bill_number=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data: TrackingResult = await res.json();
        setTrackResult(data);
        return;
      }

      if (res.status === 429) {
        setTrackError('Too many tracking requests. Please wait a moment and try again.');
      } else if (res.status === 400 || res.status === 404) {
        const errBody = await res.json().catch(() => null);
        setTrackError(
          errBody?.detail || 'No shipment found for that transport bill number. Please check and try again.'
        );
      } else {
        setTrackError('Unable to check shipment status right now. Please try again.');
      }
    } catch {
      setTrackError('Network error while checking shipment status. Please check your connection and try again.');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performTrackingLookup(trackInput);
  };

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

  const currentCapability = CAPABILITY_VIEWS.find(v => v.key === activeCapability) || CAPABILITY_VIEWS[0];
  const recoveryRate = liveStats.total_freight > 0
    ? Math.round((liveStats.collected / liveStats.total_freight) * 100)
    : 0;

  const navLogoSrc = resolvedTheme === 'light'
    ? '/cargoflow-logo.png'
    : '/cargoflow-logo-sidebar.png';

  const footerLogoSrc = resolvedTheme === 'light'
    ? '/cargoflow-logo.png'
    : '/cargoflow-logo-sidebar.png';

  return (
    <div ref={rootRef} className="cf-lp-root">
      {/* 1. Navigation Header */}
      <header className={`cf-lp-nav ${scrolled ? 'is-scrolled' : 'is-over-hero'}`}>
        <div className="cf-lp-nav-inner">
          <a href="#top" className="cf-lp-brand" aria-label="CargoFlow Home">
            <img src={navLogoSrc} alt="CargoFlow" className="cf-lp-brand-img" />
          </a>

          <nav className="cf-lp-nav-links" aria-label="Primary navigation">
            <a href="#top">Home</a>
            <a href="#workflow">Solutions</a>
            <a href="#services">Services</a>
            <a href="#capabilities">Features</a>
            <a href="#about">About</a>
          </nav>

          <div className="cf-lp-nav-actions">
            {onThemeChange && (
              <button
                type="button"
                role="switch"
                aria-checked={resolvedTheme === 'light'}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
                title={`Theme: ${resolvedTheme === 'dark' ? 'Dark' : 'Light'} (click to switch)`}
                className={`cf-lp-theme-toggle ${resolvedTheme === 'light' ? 'is-light' : 'is-dark'}`}
                onClick={() => onThemeChange(resolvedTheme === 'dark' ? 'light' : 'dark')}
              >
                <span className="cf-lp-theme-track">
                  <span className="cf-lp-theme-icon moon" aria-hidden="true">
                    <Moon size={12} />
                  </span>
                  <span className="cf-lp-theme-icon sun" aria-hidden="true">
                    <Sun size={12} />
                  </span>
                  <span className="cf-lp-theme-thumb" aria-hidden="true" />
                </span>
              </button>
            )}

            <button
              type="button"
              className="cf-lp-btn-ghost"
              onClick={() => (isAuthenticated ? onEnterApp() : setLoginOpen(true))}
            >
              Login
            </button>

            <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
              Open Workspace <ArrowUpRight size={15} />
            </button>
          </div>

          <button
            type="button"
            className="cf-lp-mobile-trigger"
            onClick={() => setMobileMenuOpen(v => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        <div className={`cf-lp-mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="cf-lp-mobile-links">
            <a href="#top" onClick={() => setMobileMenuOpen(false)}>Home</a>
            <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>Solutions</a>
            <a href="#services" onClick={() => setMobileMenuOpen(false)}>Services</a>
            <a href="#capabilities" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
          </div>
          <div className="cf-lp-mobile-actions">
            {onThemeChange && (
              <div className="cf-lp-mobile-theme-row">
                <span>Appearance</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={resolvedTheme === 'light'}
                  aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
                  className={`cf-lp-theme-toggle ${resolvedTheme === 'light' ? 'is-light' : 'is-dark'}`}
                  onClick={() => onThemeChange(resolvedTheme === 'dark' ? 'light' : 'dark')}
                >
                  <span className="cf-lp-theme-track">
                    <span className="cf-lp-theme-icon moon" aria-hidden="true">
                      <Moon size={12} />
                    </span>
                    <span className="cf-lp-theme-icon sun" aria-hidden="true">
                      <Sun size={12} />
                    </span>
                    <span className="cf-lp-theme-thumb" aria-hidden="true" />
                  </span>
                </button>
              </div>
            )}
            <div className="cf-lp-mobile-ctas">
              <button
                type="button"
                className="cf-lp-btn-ghost"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (isAuthenticated) onEnterApp();
                  else setLoginOpen(true);
                }}
              >
                Login
              </button>
              <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                Open Workspace <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Full-Bleed Cinematic Hero Section */}
      <section id="top" className={`cf-lp-hero ${trackResult || trackError ? 'has-tracking-result' : ''}`}>
        <img
          src="/assets/hero-fleet-terminal.jpg"
          alt="Row of container transport trucks led by an orange semi-truck at a logistics terminal at sunset"
          className="cf-lp-hero-bg"
          loading="eager"
          decoding="async"
        />
        <div className="cf-lp-hero-overlay" aria-hidden="true" />

        <div className="cf-lp-container cf-lp-hero-inner">
          <div className="cf-lp-hero-content">
            <h1>
              Moving goods.
              <br />
              Managing business.
              <br />
              <span className="cf-lp-hero-highlight">Made simpler.</span>
            </h1>
            <p className="cf-lp-hero-desc">
              Bring bookings, billing, warehouse operations, dispatch, and collections together with CargoFlow — your transport operations workspace.
            </p>

            <div className="cf-lp-hero-track">
              <label htmlFor="hero-track-input" className="cf-lp-hero-track-label">
                Track your shipment
              </label>
              <form className="cf-lp-track-unified" onSubmit={handleTrackSubmit} noValidate>
                <div className="cf-lp-track-input-box">
                  <Search size={16} className="cf-lp-track-input-icon" aria-hidden="true" />
                  <input
                    id="hero-track-input"
                    type="text"
                    value={trackInput}
                    onChange={e => {
                      setTrackInput(e.target.value);
                      if (trackError) setTrackError('');
                    }}
                    placeholder="Enter your transport bill number"
                    autoComplete="off"
                    disabled={trackLoading}
                  />
                </div>
                <button type="submit" className="cf-lp-track-submit" disabled={trackLoading}>
                  {trackLoading ? (
                    <>
                      <Loader2 size={15} className="cf-lp-spin" aria-hidden="true" />
                      Tracking...
                    </>
                  ) : (
                    <>
                      Track Shipment
                      <ArrowRight size={15} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              <div className="cf-lp-hero-track-meta">
                <span className="cf-lp-track-hint">No login required.</span>
                <a href="#capabilities" className="cf-lp-hero-text-link">
                  Explore Platform <span aria-hidden="true">↓</span>
                </a>
              </div>

              <div className="cf-lp-hero-sequence" aria-label="Operational sequence">
                <span>Bookings</span>
                <span className="cf-lp-seq-arrow" aria-hidden="true">→</span>
                <span>Warehouse</span>
                <span className="cf-lp-seq-arrow" aria-hidden="true">→</span>
                <span>Dispatch</span>
                <span className="cf-lp-seq-arrow" aria-hidden="true">→</span>
                <span>Collections</span>
              </div>
            </div>
          </div>

          {trackError && (
            <div className="cf-lp-track-error cf-lp-hero-result-panel" role="alert">
              <div className="cf-lp-track-error-msg">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{trackError}</span>
              </div>
              <div className="cf-lp-track-error-actions">
                <button
                  type="button"
                  className="cf-lp-track-retry"
                  onClick={() => performTrackingLookup(trackInput)}
                  disabled={trackLoading}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Retry
                </button>
                <button
                  type="button"
                  className="cf-lp-track-close"
                  onClick={() => setTrackError('')}
                  aria-label="Dismiss error"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

          {trackResult && (
            <div className="cf-lp-track-result cf-lp-hero-result-panel" aria-live="polite">
              <div className="cf-lp-track-result-head">
                <div className="cf-lp-track-bill-meta">
                  <span className="cf-lp-track-label">Transport Bill Number</span>
                  <div className="cf-lp-track-bill-row">
                    <strong>{trackResult.bill_number}</strong>
                    <span className={`cf-lp-track-badge status-${trackResult.status_category}`}>
                      {trackResult.current_status}
                    </span>
                  </div>
                </div>

                <div className="cf-lp-track-head-right">
                  <div className="cf-lp-track-details">
                    {trackResult.booking_date && (
                      <div className="cf-lp-track-detail">
                        <span>Booking Date</span>
                        <b>{formatDate(trackResult.booking_date)}</b>
                      </div>
                    )}
                    {trackResult.destination && (
                      <div className="cf-lp-track-detail">
                        <span>Destination</span>
                        <b>
                          <MapPin size={13} aria-hidden="true" /> {trackResult.destination}
                        </b>
                      </div>
                    )}
                    {trackResult.last_updated && (
                      <div className="cf-lp-track-detail">
                        <span>Last Updated</span>
                        <b>
                          <Clock size={13} aria-hidden="true" /> {formatDateTime(trackResult.last_updated)}
                        </b>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="cf-lp-track-close"
                    onClick={() => setTrackResult(null)}
                    aria-label="Close tracking result"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="cf-lp-track-timeline-wrap">
                <span className="cf-lp-track-label">Shipment Progress</span>
                <ol className="cf-lp-track-timeline">
                  {trackResult.timeline.map(step => (
                    <li key={step.key} className={`cf-lp-track-step is-${step.status}`}>
                      <div className="cf-lp-track-marker" aria-hidden="true">
                        {step.status === 'completed' ? (
                          <CheckCircle2 size={16} />
                        ) : step.status === 'exception' ? (
                          <AlertCircle size={16} />
                        ) : (
                          <span className="cf-lp-track-dot" />
                        )}
                      </div>
                      <div className="cf-lp-track-step-body">
                        <div className="cf-lp-track-step-head">
                          <div className="cf-lp-track-step-title-row">
                            <h4>{step.label}</h4>
                            {step.status === 'current' && (
                              <span className="cf-lp-track-current-pill">Current Stage</span>
                            )}
                          </div>
                          {step.timestamp && <time>{formatDateTime(step.timestamp)}</time>}
                        </div>
                        <p>{step.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Introduction Section */}
      <section id="about" className="cf-lp-section cf-lp-intro-section">
        <div className="cf-lp-container">
          <div className="cf-lp-intro-header">
            <h2>Transport operations, brought together.</h2>
            <p>
              CargoFlow helps transport businesses organize everyday operations through one connected digital workspace.
            </p>
          </div>

          <div className="cf-lp-intro-highlights">
            <article className="cf-lp-highlight-item" data-reveal style={{ '--cf-stagger': 0 } as React.CSSProperties}>
              <img
                src={
                  resolvedTheme === 'light'
                    ? '/assets/icons/booking-billing-icon-light.png'
                    : '/assets/icons/booking-billing-icon.png'
                }
                alt=""
                aria-hidden="true"
                className="cf-lp-highlight-img"
                loading="lazy"
                decoding="async"
              />
              <h3>Manage Bookings &amp; Bills.</h3>
              <p>Record consignor, consignee, and itemized goods with instant LR billing and register tracking.</p>
            </article>

            <article className="cf-lp-highlight-item" data-reveal style={{ '--cf-stagger': 1 } as React.CSSProperties}>
              <img
                src={
                  resolvedTheme === 'light'
                    ? '/assets/icons/warehouse-dispatch-icon-light.png'
                    : '/assets/icons/warehouse-dispatch-icon.png'
                }
                alt=""
                aria-hidden="true"
                className="cf-lp-highlight-img"
                loading="lazy"
                decoding="async"
              />
              <h3>Organize Warehouse &amp; Dispatch.</h3>
              <p>Group godown stock by delivery area, print loading lists, and assign trips on Dispatch Runsheets.</p>
            </article>

            <article className="cf-lp-highlight-item" data-reveal style={{ '--cf-stagger': 2 } as React.CSSProperties}>
              <img
                src={
                  resolvedTheme === 'light'
                    ? '/assets/icons/collections-reports-icon-light.png'
                    : '/assets/icons/collections-reports-icon.png'
                }
                alt=""
                aria-hidden="true"
                className="cf-lp-highlight-img"
                loading="lazy"
                decoding="async"
              />
              <h3>Monitor Collections &amp; Reports.</h3>
              <p>Verify driver cash deposits, track pending Baaqi aging, and review freight recovery trends.</p>
            </article>
          </div>
        </div>
      </section>

      {/* 4. Services Section (Serpentine Hexagonal Layout) */}
      <section id="services" className="cf-lp-section cf-lp-services-section">
        <div className="cf-lp-container">
          <div className="cf-lp-section-head">
            <h2>Everything your transport business needs.</h2>
            <p>Dedicated operational desks built for transport offices, godown staff, dispatchers, and cashiers.</p>
          </div>

          <div
            className="cf-lp-serp-wrap"
            onMouseLeave={() => setActiveWorkflowStep(null)}
          >
            {/* Continuous serpentine orange connector for 4x2 desktop layout */}
            <svg
              className="cf-lp-serp-svg"
              viewBox="0 0 1000 336"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M 125 54 L 895 54 Q 960 54 960 168 Q 960 282 895 282 L 125 282"
                fill="none"
                stroke="var(--cf-brand-orange)"
                strokeWidth="1.75"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <ol className="cf-lp-serp-grid">
              {SERVICE_CAPABILITIES.map(item => {
                const isActive = activeWorkflowStep === item.num;
                return (
                  <li
                    key={item.num}
                    className={`cf-lp-serp-step step-${item.num} ${isActive ? 'is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="cf-lp-serp-trigger"
                      aria-expanded={isActive}
                      onMouseEnter={() => setActiveWorkflowStep(item.num)}
                      onFocus={() => setActiveWorkflowStep(item.num)}
                      onBlur={() => setActiveWorkflowStep(prev => (prev === item.num ? null : prev))}
                      onClick={() => setActiveWorkflowStep(prev => (prev === item.num ? null : item.num))}
                    >
                      <div className="cf-lp-hex-wrap">
                        <svg className="cf-lp-hex-svg" viewBox="0 0 100 112" aria-hidden="true">
                          <polygon
                            points="50,3 95,28 95,84 50,109 5,84 5,28"
                            className="cf-lp-hex-poly"
                          />
                        </svg>
                        <FeatureIcon name={item.icon} theme={resolvedTheme} className="cf-lp-serp-icon" />
                      </div>

                      <div className="cf-lp-serp-meta">
                        <span className="cf-lp-serp-num">{item.num}</span>
                        <h3>{item.title}</h3>
                      </div>
                    </button>

                    <div className={`cf-lp-serp-desc ${isActive ? 'is-open' : ''}`} role="region" aria-label={item.title}>
                      <p>{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* 5. Transport Photography Split Section (White Truck Highway) */}
      <section className="cf-lp-section cf-lp-editorial-section">
        <div className="cf-lp-container cf-lp-editorial-split">
          <div className="cf-lp-editorial-media" data-reveal="image">
            <img
              src="/assets/highway-white-truck.jpg"
              alt="White commercial transport truck travelling along a highway at sunset"
              className="cf-lp-editorial-img"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="cf-lp-editorial-copy" data-reveal>
            <h2>Built around real transport workflows.</h2>
            <p>
              From booking goods to managing dispatch and monitoring collections, CargoFlow helps keep essential business operations organized.
            </p>
            <a href="#capabilities" className="cf-lp-editorial-cta">
              Discover the Platform <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>

      {/* 6. Product Capabilities Section */}
      <section id="capabilities" className="cf-lp-section cf-lp-capabilities-section">
        <div className="cf-lp-container">
          <div className="cf-lp-section-head" data-reveal>
            <h2>Your operations. One connected workspace.</h2>
            <p>
              {liveStats.is_live
                ? 'Live summary from your CargoFlow workspace across booking, warehouse, dispatch, and collections.'
                : 'Preview the structured operational desks inside the CargoFlow application.'}
            </p>
          </div>

          <div className="cf-lp-cap-tabs" role="tablist" aria-label="CargoFlow workspace modules" data-reveal>
            {CAPABILITY_VIEWS.map(v => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={activeCapability === v.key}
                className={`cf-lp-cap-tab ${activeCapability === v.key ? 'active' : ''}`}
                onClick={() => setActiveCapability(v.key)}
              >
                {v.tab}
              </button>
            ))}
          </div>

          <div className="cf-lp-cap-panel" data-reveal>
            <div className="cf-lp-cap-info">
              <h3>{currentCapability.title}</h3>
              <p>{currentCapability.desc}</p>
              <div className="cf-lp-cap-tags">
                {currentCapability.tags.map(tag => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <button type="button" className="cf-lp-btn-primary" onClick={handleOpenWorkspace}>
                {isAuthenticated ? 'Open Workspace' : 'Login to Explore'} <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="cf-lp-preview-window">
              <div className="cf-lp-preview-bar">
                <span>
                  <b>CargoFlow</b> / {currentCapability.tab}
                </span>
                <span className="cf-lp-preview-badge">{liveStats.is_live ? 'LIVE DATA' : 'WORKSPACE VIEW'}</span>
              </div>

              <div className="cf-lp-preview-body">
                {activeCapability === 'overview' && (
                  <>
                    <div className="cf-lp-preview-kpis">
                      <div className="cf-lp-preview-kpi">
                        <small>Total Bookings</small>
                        <b>{liveStats.bookings}</b>
                      </div>
                      <div className="cf-lp-preview-kpi">
                        <small>Freight Billed</small>
                        <b className="blue">{formatMoney(liveStats.total_freight)}</b>
                      </div>
                      <div className="cf-lp-preview-kpi">
                        <small>Collected</small>
                        <b className="green">{formatMoney(liveStats.collected)}</b>
                      </div>
                      <div className="cf-lp-preview-kpi">
                        <small>Outstanding Baaqi</small>
                        <b className="orange">{formatMoney(liveStats.outstanding)}</b>
                      </div>
                    </div>
                    <div className="cf-lp-preview-caption">
                      Overview desk summarizing bookings, freight billing, verified collections, and pending balances.
                    </div>
                  </>
                )}

                {activeCapability === 'booking' && (
                  <>
                    <div className="cf-lp-preview-rows">
                      <div className="cf-lp-preview-row">
                        <span>Party Roles</span>
                        <b>Booking Customer · Sender · Receiver · Payer</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Destination Routing</span>
                        <b>State → District → Place Lookup</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Freight Calculation</span>
                        <b>Qty × Rate + Labour + Delivery</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Billing Output</span>
                        <b>Bill Register + Two-Copy LR PDF</b>
                      </div>
                    </div>
                    <div className="cf-lp-preview-caption">
                      Counter booking workflow with multi-goods line items and automatic LR bill numbering.
                    </div>
                  </>
                )}

                {activeCapability === 'dispatch' && (
                  <>
                    <div className="cf-lp-preview-rows">
                      <div className="cf-lp-preview-row">
                        <span>Godown Queue</span>
                        <b>{liveStats.in_warehouse} Bills Pending Sorting</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Active Dispatches</span>
                        <b>{liveStats.active_dispatches} Runsheets in Transit</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Physical Bill Returns</span>
                        <b className="orange">{liveStats.unreturned_bills} Bills With Driver</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Documents</span>
                        <b>Printable Loading List &amp; Driver DRS</b>
                      </div>
                    </div>
                    <div className="cf-lp-preview-caption">
                      Warehouse staging and Dispatch Runsheet tracking from godown sorting to bill return.
                    </div>
                  </>
                )}

                {activeCapability === 'analytics' && (
                  <>
                    <div className="cf-lp-preview-rows">
                      <div className="cf-lp-preview-row">
                        <span>Collection Recovery Rate</span>
                        <b className="green">{recoveryRate}%</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Billed vs Collected</span>
                        <b>7-Day Trend Comparison</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Baaqi Aging Windows</span>
                        <b>0–7 · 8–15 · 16–30 · 30+ Days</b>
                      </div>
                      <div className="cf-lp-preview-row">
                        <span>Breakdown Views</span>
                        <b>Pipeline Stages · Payment Modes · Top Parties</b>
                      </div>
                    </div>
                    <div className="cf-lp-preview-caption">
                      Built-in financial and operational reporting for transport business owners.
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Workflow Section (6 Stages) */}
      <section id="workflow" className="cf-lp-section cf-lp-workflow-section">
        <div className="cf-lp-container">
          <div className="cf-lp-section-head" data-reveal>
            <h2>From booking to collection.</h2>
            <p>Every stage of transport operations connected in one clear sequence.</p>
          </div>

          <ol className="cf-lp-timeline">
            {WORKFLOW_STEPS.map((step, idx) => (
              <li
                key={step.num}
                className="cf-lp-timeline-step"
                data-reveal
                style={{ '--cf-stagger': idx } as React.CSSProperties}
              >
                <div className="cf-lp-timeline-marker">
                  <span className="cf-lp-timeline-num">{step.num}</span>
                </div>
                <div className="cf-lp-timeline-content">
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 8. Final Call to Action */}
      <section className="cf-lp-section cf-lp-cta-section">
        <div className="cf-lp-container">
          <div className="cf-lp-cta-banner" data-reveal>
            <div className="cf-lp-cta-copy">
              <h2>Bring your transport operations together.</h2>
              <p>Manage the essential parts of your transport business with CargoFlow.</p>
            </div>
            <div className="cf-lp-cta-actions">
              <button type="button" className="cf-lp-cta-primary" onClick={handleOpenWorkspace}>
                Open CargoFlow <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className="cf-lp-btn-ghost cf-lp-cta-login"
                onClick={() => (isAuthenticated ? onEnterApp() : setLoginOpen(true))}
              >
                Login
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Corporate Footer */}
      <footer className="cf-lp-footer">
        <div className="cf-lp-container">
          <div className="cf-lp-footer-grid" data-reveal>
            <div className="cf-lp-footer-brand">
              <img src={footerLogoSrc} alt="CargoFlow" className="cf-lp-brand-img" />
              <p>
                Transport Operations Management System for bookings, billing, godown staging, dispatch runsheets, and collections.
              </p>
            </div>

            <div className="cf-lp-footer-col">
              <b>Product</b>
              <a href="#about">Overview</a>
              <a href="#capabilities">Workspace Preview</a>
              <a href="#workflow">Operational Workflow</a>
            </div>

            <div className="cf-lp-footer-col">
              <b>Services</b>
              <a href="#services">Booking &amp; Billing</a>
              <a href="#services">Warehouse &amp; Dispatch</a>
              <a href="#services">Bill Returns &amp; Baaqi</a>
              <a href="#services">Cashier &amp; Reports</a>
            </div>

            <div className="cf-lp-footer-col">
              <b>Workspace</b>
              <button type="button" onClick={handleOpenWorkspace}>
                {isAuthenticated ? 'Open Workspace' : 'Open CargoFlow'}
              </button>
              <button type="button" onClick={() => (isAuthenticated ? onEnterApp() : setLoginOpen(true))}>
                Staff Login
              </button>
            </div>
          </div>

          <div className="cf-lp-footer-bottom">
            <span>© {new Date().getFullYear()} CargoFlow. Transport Operations Management System.</span>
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
                <p style={{ color: 'var(--cf-text-secondary)' }}>
                  Use your staff account credentials or pick a role below to test.
                </p>
              </div>
              <button className="modal-close" onClick={() => setLoginOpen(false)} aria-label="Close login modal">
                <X size={18} />
              </button>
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
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setAuthError('');
                  }}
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
              <button
                type="submit"
                className="cf-lp-cta-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: '6px' }}
                disabled={authLoading}
              >
                {authLoading ? 'Signing in...' : 'Sign In & Open Workspace'} <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
