import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../All_Section_logo.png';
import EmptyState from '../components/EmptyState';
import OrderItems from '../components/OrderItems';
import PageLoader from '../components/PageLoader';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useOrders } from '../context/OrdersContext';
import { useToast } from '../context/ToastContext';
import { formatDate, money } from '../utils/format';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'available', label: 'Available Deliveries', icon: 'bag' },
  { id: 'active', label: 'Active Delivery', icon: 'truck' },
  { id: 'history', label: 'Delivery History', icon: 'clock' },
  { id: 'earnings', label: 'Earnings & Payouts', icon: 'wallet' },
  { id: 'profile', label: 'My Profile & Vehicle', icon: 'rider' },
];

const ACTIVE_STATUSES = ['Ready for Pickup', 'Picked Up', 'On the Way'];

function Icon({ name, className = 'h-5 w-5' }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const shapes = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    truck: (
      <>
        <path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" />
        <circle cx="7.5" cy="19" r="1.7" />
        <circle cx="17.5" cy="19" r="1.7" />
      </>
    ),
    bag: (
      <>
        <path d="M5 8h14l1 13H4L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2M8 12v1M16 12v1" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 6 12 12 16 14" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h2" />
        <path d="M6 5V3h12v2" />
      </>
    ),
    rider: (
      <>
        <circle cx="9" cy="7" r="4" />
        <path d="M3 21v-2a6 6 0 0 1 12 0v2M16 11h2l3 3v4h-2M15 18h-3" />
        <circle cx="16" cy="18" r="1.5" />
        <circle cx="8" cy="18" r="1.5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 5 5" />
      </>
    ),
    bell: (
      <>
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2" />
      </>
    ),
    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    store: (
      <>
        <path d="M3 10v10h18V10M2 10l2-7h16l2 7" />
        <path d="M2 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 2 2 0 0 0 2 0M9 20v-6h6v6" />
      </>
    ),
    phone: (
      <>
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...common}>
      {shapes[name] || shapes.grid}
    </svg>
  );
}

function MetricCard({ title, value, sub, icon, tone = 'blue', badge = 'Database', onClick }) {
  const toneClass = {
    blue: 'bg-blue-50 text-blue-600 ring-blue-100',
    purple: 'bg-violet-50 text-violet-600 ring-violet-100',
    orange: 'bg-orange-50 text-orange-600 ring-orange-100',
    green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  }[tone] || 'bg-blue-50 text-blue-600 ring-blue-100';

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_5px_20px_rgba(19,37,74,0.04)] transition hover:-translate-y-0.5 hover:shadow-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ${toneClass}`}>
          <Icon name={icon} />
        </span>
        <span className="text-xs font-semibold text-slate-400">{badge}</span>
      </div>
      <p className="mt-4 text-2xl font-black tracking-tight text-[#111c35] sm:text-[28px]">{value}</p>
      <p className="mt-1 text-sm font-semibold text-slate-500">{title}</p>
      {sub && <p className="mt-2 text-xs text-slate-400">{sub}</p>}
    </button>
  );
}

function Panel({ title, icon, action, children, className = '' }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_20px_rgba(19,37,74,0.04)] ${className}`}>
      <div className="flex min-h-[58px] items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight text-[#111c35]">
          <span className="text-orange-600"><Icon name={icon} /></span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function RiderDashboard() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const { orders, available, riderEarnings, loading, error, refresh, refreshEarnings, updateStatus } = useOrders();
  const { toast } = useToast();

  const [section, setSection] = useState(() => {
    const savedSection = localStorage.getItem('tripti_rider_section');
    return NAV.some((item) => item.id === savedSection) ? savedSection : 'dashboard';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [deliveredSearch, setDeliveredSearch] = useState('');
  const [deliveredPage, setDeliveredPage] = useState(1);
  const [busy, setBusy] = useState('');
  const [earningsPeriod, setEarningsPeriod] = useState('weekly');
  const [isOnline, setIsOnline] = useState(() => localStorage.getItem('tripti_rider_online') !== 'false');

  useEffect(() => {
    refreshEarnings(earningsPeriod).catch(() => {});
  }, [earningsPeriod]);

  useEffect(() => {
    localStorage.setItem('tripti_rider_section', section);
  }, [section]);

  const toggleOnline = () => {
    const next = !isOnline;
    setIsOnline(next);
    localStorage.setItem('tripti_rider_online', next ? 'true' : 'false');
    toast(next ? 'You are now Online and available for orders' : 'You are now Offline');
  };

  const signOut = async () => {
    await logout();
    navigate('/rider/login', { replace: true });
  };

  if (currentUser?.status !== 'approved') {
    const pending = currentUser?.status === 'pending';
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6fb] px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-lg">
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${pending ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-red-50 text-red-700 ring-1 ring-red-200'}`}>
            {pending ? 'Application Pending Review' : 'Application Not Approved'}
          </span>
          <h1 className="mt-4 text-2xl font-black text-[#111c35]">
            {pending ? 'We are reviewing your rider application' : 'Your rider application was not approved'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {pending
              ? 'Thank you for registering with Tripti. Our administrators are currently verifying your vehicle and contact details. You will be able to accept orders once approved.'
              : 'Rider dashboard access is currently unavailable for this account. Please reach out to Tripti support.'}
          </p>
          <button onClick={signOut} className="btn-outline mt-6 !px-5 !py-2.5 text-xs font-bold">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const matchesSearch = (order) =>
    !search.trim() ||
    [order.code, order.customerName, order.phone, order.address, order.restaurantName, order.restaurantAddress].some(
      (value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase())
    );

  const visibleAvailable = useMemo(() => available.filter(matchesSearch), [available, search]);
  const active = useMemo(
    () => orders.filter((order) => ACTIVE_STATUSES.includes(order.status) && matchesSearch(order)),
    [orders, search]
  );
  const assignedActive = useMemo(
    () => orders.filter((order) => ACTIVE_STATUSES.includes(order.status)),
    [orders]
  );
  const history = useMemo(
    () => orders.filter((order) => order.status === 'Delivered' && matchesSearch(order)),
    [orders, search]
  );
  const deliveredCustomers = useMemo(() => {
    const query = deliveredSearch.trim().toLowerCase();
    return orders
      .filter((order) => order.status === 'Delivered')
      .filter((order) => !query || [
        order.customerPublicId,
        order.customerId,
        order.restaurantPublicId,
        order.restaurantId,
        order.code,
        order.customerName,
        order.restaurantName,
      ].some((value) => String(value || '').toLowerCase().includes(query)))
      .sort((a, b) => new Date(b.deliveredAt || b.updatedAt || b.createdAt) - new Date(a.deliveredAt || a.updatedAt || a.createdAt));
  }, [orders, deliveredSearch]);
  const deliveredPageSize = 10;
  const deliveredPageCount = Math.max(1, Math.ceil(deliveredCustomers.length / deliveredPageSize));
  useEffect(() => {
    setDeliveredPage((page) => Math.min(page, deliveredPageCount));
  }, [deliveredPageCount]);
  const pagedDeliveredCustomers = deliveredCustomers.slice(
    (deliveredPage - 1) * deliveredPageSize,
    deliveredPage * deliveredPageSize
  );

  const todayCompletedCount = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    return orders.filter(
      (o) => o.status === 'Delivered' && new Date(o.deliveredAt || o.updatedAt || o.createdAt)
        .toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) === todayStr
    ).length;
  }, [orders]);

  const changeStatus = async (code, status) => {
    setBusy(`${code}:${status}`);
    try {
      await updateStatus(code, status);
      if (status === 'Picked Up') toast(`Order ${code} assigned to you`);
      else if (status === 'On the Way') toast('Delivery started');
      else toast('Order delivered successfully');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const heading = NAV.find((item) => item.id === section)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-[#111c35]">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <button
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Left Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col bg-[#111c35] text-white shadow-xl transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Logo */}
        <div className="p-3">
          <div className="flex h-[64px] items-center justify-between rounded-xl px-3">
            <img src={logo} alt="TRIPTI" className="h-10 w-auto max-w-[170px] object-contain" />
            <button
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sidebar Nav Items */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {NAV.map((item) => {
            const isActive = item.id === section;
            const badgeCount =
              item.id === 'available' ? available.length : item.id === 'active' ? active.length : undefined;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[13px] font-bold transition ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-950/20'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-black text-white">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Logout Button */}
        <div className="mx-3 border-t border-white/10 py-3">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-bold text-slate-300 hover:bg-white/8 hover:text-white transition"
          >
            <Icon name="logout" className="h-5 w-5" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-h-screen lg:pl-[250px]">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              className="rounded-lg p-2 text-[#263754] hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Icon name="menu" />
            </button>

            {/* Search Bar */}
            <div className="relative flex max-w-[540px] flex-1 items-center">
              <Icon name="search" className="absolute left-3.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full rounded-full border border-slate-200 bg-[#fbfcff] pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-50"
                placeholder="Search orders, restaurants, locations..."
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 text-slate-400 hover:text-slate-600"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Right Header Controls */}
            <div className="ml-auto flex items-center gap-3">
              {/* Online/Offline Toggle */}
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/80 px-3 py-1.5 shadow-xs">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    isOnline ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-slate-400'
                  }`}
                />
                <span className="text-xs font-bold text-slate-700">{isOnline ? 'Online' : 'Offline'}</span>
                <button
                  type="button"
                  onClick={toggleOnline}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                  aria-label="Toggle rider online status"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                      isOnline ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="relative grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 transition"
                  title="Available Deliveries"
                  aria-expanded={notificationsOpen}
                >
                  <Icon name="bell" className="h-5 w-5" />
                  {available.length > 0 && (
                    <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                      {available.length}
                    </span>
                  )}
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-40 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">
                        Available Deliveries
                      </p>
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                        {available.length} ready
                      </span>
                    </div>
                    {available.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No pickup orders right now.</p>
                    ) : (
                      <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                        {available.slice(0, 5).map((order) => (
                          <button
                            key={order.code}
                            type="button"
                            onClick={() => {
                              setSection('available');
                              setNotificationsOpen(false);
                            }}
                            className="flex w-full flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-slate-50"
                          >
                            <span className="text-xs font-bold text-[#111c35]">{order.code}</span>
                            <span className="truncate text-[11px] text-slate-500">{order.restaurantName}</span>
                            <span className="text-[10px] font-semibold text-orange-600">{money(order.total)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Refresh Button */}
              <button
                onClick={refresh}
                disabled={loading}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 transition disabled:animate-spin"
                title="Refresh dashboard"
              >
                <Icon name="refresh" className={`h-5 w-5 ${loading ? 'animate-spin text-orange-600' : ''}`} />
              </button>

              {/* Rider Profile on Top Right */}
              <div className="flex items-center gap-2.5">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-orange-500 text-lg font-black text-white shadow-xs">
                  {(currentUser?.name || 'T').slice(0, 1).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="truncate text-sm font-extrabold text-[#111c35] max-w-36">
                    {currentUser?.name || 'Tripti Rider'}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400">Delivery Partner</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          {/* Section Heading & Date Badge */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-100 text-orange-600">
                <Icon name={NAV.find((item) => item.id === section)?.icon || 'grid'} className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                  {section === 'dashboard' ? 'Overview' : heading}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  {section === 'dashboard'
                    ? 'A summary of your deliveries, earnings, and recent customers.'
                    : `Manage and view ${heading.toLowerCase()}.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-800">
              <Icon name="calendar" className="h-4 w-4" />
              <span>{new Date().toLocaleDateString('en-BD', { dateStyle: 'medium' })}</span>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
            >
              <span>{error}</span>
              <button onClick={refresh} className="underline font-bold">
                Retry
              </button>
            </div>
          )}

          {/* Overview statistics */}
          {section === 'dashboard' && <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Today's Deliveries"
              value={todayCompletedCount}
              sub="Successfully completed today"
              icon="truck"
              tone="blue"
              badge="Database"
              onClick={() => setSection('history')}
            />
            <MetricCard
              title="Active / Pending Orders"
              value={assignedActive.length}
              sub="Assigned orders currently in progress"
              icon="bag"
              tone="purple"
              badge="Live"
              onClick={() => setSection('active')}
            />
            <MetricCard
              title="Today's Earnings"
              value={money(riderEarnings?.todayEarnings ?? 0)}
              sub="৳50 per completed delivery"
              icon="wallet"
              tone="orange"
              badge="Database"
              onClick={() => setSection('earnings')}
            />
            <MetricCard
              title="Total Wallet Balance"
              value={money(riderEarnings?.totalEarnings ?? 0)}
              sub="Recorded commissions; no payout records"
              icon="wallet"
              tone="green"
              badge="Live"
              onClick={() => setSection('earnings')}
            />
          </div>}

          {/* Page Loader */}
          {loading && !orders.length && !available.length ? (
            <PageLoader label="Loading rider orders…" />
          ) : (
            <div className="space-y-6">
              {/* CURRENT ACTIVE DELIVERY SECTION */}
              <div className={section === 'active' ? 'block' : 'hidden'}>
                <Panel
                  title="Current Active Delivery"
                  icon="truck"
                  action={
                    active.length > 0 && (
                      <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                        {active.length} Ongoing
                      </span>
                    )
                  }
                >
                  {active.length === 0 ? (
                    <div className="p-8 text-center">
                      <EmptyState
                        title="No active deliveries"
                        description="Pick up an order from the available deliveries list to start a delivery."
                      />
                      {available.length > 0 && (
                        <button
                          onClick={() => setSection('available')}
                          className="btn-primary mt-4 inline-flex items-center gap-2 !px-4 !py-2 text-xs"
                        >
                          View {available.length} Available Requests <Icon name="arrow" className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid gap-4 p-4 lg:grid-cols-2">
                      {active.map((order) => (
                        <article
                          key={order.code}
                          className="rounded-xl border border-slate-200/90 bg-[#fbfcff] p-5 shadow-xs transition hover:border-orange-200"
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-black tracking-tight text-[#111c35]">{order.code}</h3>
                                <StatusBadge status={order.status} />
                              </div>
                              <p className="mt-1 text-xs text-slate-400">Updated {formatDate(order.updatedAt)}</p>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {order.payment === 'COD' ? 'Collect COD' : 'Demo Paid'}
                              </span>
                              <p className="text-lg font-black text-[#111c35]">{money(order.total)}</p>
                            </div>
                          </div>

                          <div className="mt-4 space-y-3 text-sm">
                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5 text-orange-600 shrink-0">
                                <Icon name="store" className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                                  Pickup From Restaurant
                                </p>
                                <p className="font-bold text-[#111c35]">{order.restaurantName}</p>
                                <p className="text-xs text-slate-500">{order.restaurantAddress}</p>
                              </div>
                            </div>

                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5 text-emerald-600 shrink-0">
                                <Icon name="pin" className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                                  Drop-off To Customer
                                </p>
                                <p className="font-bold text-[#111c35]">{order.customerName}</p>
                                <p className="text-xs text-slate-500">{order.address}</p>
                                {order.phone && (
                                  <a
                                    href={`tel:${order.phone}`}
                                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"
                                  >
                                    <Icon name="phone" className="h-3.5 w-3.5" /> Call Customer ({order.phone})
                                  </a>
                                )}
                              </div>
                            </div>

                            {order.note && (
                              <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                                Note: {order.note}
                              </div>
                            )}

                            <div className="border-t border-slate-100 pt-2">
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 mb-1">
                                Ordered Items
                              </p>
                              <OrderItems items={order.items} />
                            </div>
                          </div>

                          <div className="mt-5 pt-3 border-t border-slate-100">
                            {order.status === 'Ready for Pickup' && (
                              <button
                                type="button"
                                onClick={() => changeStatus(order.code, 'Picked Up')}
                                disabled={busy === `${order.code}:Picked Up`}
                                className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-700 transition disabled:opacity-50"
                              >
                                {busy === `${order.code}:Picked Up` ? 'Updating…' : 'Pick Up Order'}
                              </button>
                            )}
                            {order.status === 'Picked Up' && (
                              <button
                                type="button"
                                onClick={() => changeStatus(order.code, 'On the Way')}
                                disabled={busy === `${order.code}:On the Way`}
                                className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-700 transition disabled:opacity-50"
                              >
                                {busy === `${order.code}:On the Way` ? 'Updating…' : 'Start Delivery (On the Way)'}
                              </button>
                            )}

                            {order.status === 'On the Way' && (
                              <button
                                type="button"
                                onClick={() => changeStatus(order.code, 'Delivered')}
                                disabled={busy === `${order.code}:Delivered`}
                                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition disabled:opacity-50"
                              >
                                {busy === `${order.code}:Delivered` ? 'Updating…' : 'Mark as Delivered'}
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>

              {/* AVAILABLE DELIVERIES SECTION */}
              {section === 'available' && (
                <Panel
                  title="Available Deliveries (Ready for Pickup)"
                  icon="bag"
                  action={
                    visibleAvailable.length > 0 && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                        {visibleAvailable.length} Requests Available
                      </span>
                    )
                  }
                >
                  {visibleAvailable.length === 0 ? (
                    <div className="p-8 text-center">
                      <EmptyState
                        title="No pickup orders available"
                        description="Orders marked ready by restaurants will appear here automatically. Refresh in a moment."
                      />
                    </div>
                  ) : (
                    <div className="grid gap-4 p-4 lg:grid-cols-2">
                      {visibleAvailable.map((order) => (
                        <article
                          key={order.code}
                          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-orange-300 hover:shadow-md"
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-black tracking-tight text-[#111c35]">{order.code}</h3>
                                <StatusBadge status={order.status} />
                              </div>
                              <p className="mt-1 text-xs text-slate-400">Ready since {formatDate(order.updatedAt)}</p>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {order.payment === 'COD' ? 'Collect COD' : 'Online Paid'}
                              </span>
                              <p className="text-lg font-black text-[#111c35]">{money(order.total)}</p>
                            </div>
                          </div>

                          <div className="mt-3 space-y-2.5 text-sm">
                            <div>
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                                Pick up from
                              </p>
                              <p className="font-bold text-[#111c35]">{order.restaurantName}</p>
                              <p className="text-xs text-slate-500">{order.restaurantAddress}</p>
                            </div>
                            <div>
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                                Deliver to
                              </p>
                              <p className="font-bold text-[#111c35]">{order.customerName}</p>
                              <p className="text-xs text-slate-500">{order.address}</p>
                            </div>
                            <div className="border-t border-slate-100 pt-2">
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 mb-1">
                                Items
                              </p>
                              <OrderItems items={order.items} />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => changeStatus(order.code, 'Picked Up')}
                            disabled={busy === `${order.code}:Picked Up`}
                            className="mt-4 w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-700 transition disabled:opacity-50"
                          >
                            {busy === `${order.code}:Picked Up` ? 'Claiming Order…' : 'Pick Up This Order'}
                          </button>
                          <p className="mt-2 text-center text-[11px] text-slate-400">
                            Picking up assigns this order to your route immediately.
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </Panel>
              )}

              {/* DELIVERY HISTORY SECTION */}
              {section === 'history' && (
                <Panel
                  title="Delivery History"
                  icon="clock"
                  action={
                    history.length > 0 && (
                      <span className="text-xs font-semibold text-slate-500">{history.length} completed orders</span>
                    )
                  }
                >
                  {history.length === 0 ? (
                    <div className="p-8 text-center">
                      <EmptyState
                        title="No completed deliveries yet"
                        description="Completed orders and delivery commissions will appear here."
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[700px] text-left text-sm">
                        <thead className="bg-[#f4f6fb] text-[11px] font-extrabold uppercase tracking-wide text-[#44516b]">
                          <tr>
                            <th className="px-4 py-3">Order ID</th>
                            <th className="px-4 py-3">Restaurant</th>
                            <th className="px-4 py-3">Customer & Destination</th>
                            <th className="px-4 py-3">Payment</th>
                            <th className="px-4 py-3">Order Total</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Delivered At</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {history.map((order) => (
                            <tr key={order.code} className="hover:bg-slate-50/60 transition-colors">
                              <td className="px-4 py-3.5 font-bold text-[#111c35]">{order.code}</td>
                              <td className="px-4 py-3.5 text-slate-700">{order.restaurantName}</td>
                              <td className="px-4 py-3.5 text-slate-700">
                                <div>
                                  <p className="font-semibold text-[#111c35]">{order.customerName}</p>
                                  <p className="text-xs text-slate-500 truncate max-w-[200px]">{order.address}</p>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">{order.payment}</td>
                              <td className="px-4 py-3.5 font-bold text-[#111c35]">{money(order.total)}</td>
                              <td className="px-4 py-3.5">
                                <StatusBadge status={order.status} />
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(order.updatedAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
              )}

              {/* EARNINGS & PAYOUTS SECTION */}
              {section === 'earnings' && (
                <Panel
                  title="Earnings & Payouts"
                  icon="wallet"
                  action={
                    <select
                      className="input !w-auto !py-1.5 !text-xs font-bold"
                      value={earningsPeriod}
                      onChange={(e) => setEarningsPeriod(e.target.value)}
                    >
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  }
                >
                  <div className="p-5 space-y-5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-orange-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-orange-700">Today's Commission</p>
                        <p className="mt-1 text-2xl font-black text-orange-950">
                          {money(riderEarnings?.todayEarnings ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-orange-700">Fixed commission: ৳50 / delivery</p>
                      </div>
                      <div className="rounded-xl bg-[#f6f8fc] p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Month to Date</p>
                        <p className="mt-1 text-2xl font-black text-[#111c35]">
                          {money(riderEarnings?.monthlyEarnings || 0)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">Accumulated this month</p>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Total All-Time</p>
                        <p className="mt-1 text-2xl font-black text-emerald-950">
                          {money(riderEarnings?.totalEarnings ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-emerald-700">
                          {riderEarnings?.completedDeliveries ?? history.length} completed deliveries
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-500">Earnings Breakdown ({earningsPeriod})</p>
                      {riderEarnings?.history?.some((item) => Number(item.deliveries) > 0) ? (
                        <div className="overflow-x-auto">
                        <div className="flex h-44 items-end gap-3 border-b border-l border-slate-200 px-3 pb-0 pt-4" style={{ minWidth: `${riderEarnings.history.length * 34}px` }}>
                          {riderEarnings.history.map((item) => {
                            const max = Math.max(50, ...riderEarnings.history.map((entry) => Number(entry.earnings)));
                            const value = Number(item.earnings);
                            const percent = max === 0 ? 4 : Math.max(6, Math.round((value / max) * 100));
                            const date = new Date(`${item.period}T12:00:00`);
                            const label = Number.isNaN(date.getTime()) ? item.period : date.toLocaleDateString('en', earningsPeriod === 'yearly' ? { month: 'short', year: '2-digit' } : earningsPeriod === 'monthly' ? { day: 'numeric' } : { month: 'short', day: 'numeric' });
                            return (
                              <div key={item.period} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2 group">
                                <span className="text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition">
                                  {money(value)}
                                </span>
                                <div
                                  title={`${label}: ${money(value)} from ${item.deliveries} deliveries`}
                                  aria-label={`${label}: ${money(value)} from ${item.deliveries} deliveries`}
                                  className={`w-full max-w-10 rounded-t-md transition ${
                                    value ? 'bg-gradient-to-t from-orange-600 to-orange-400' : 'bg-slate-200'
                                  }`}
                                  style={{ height: `${percent}%` }}
                                />
                                <span className="truncate text-[10px] font-semibold text-slate-500">{label}</span>
                              </div>
                            );
                          })}
                        </div>
                        </div>
                      ) : (
                        <div className="grid min-h-[16rem] place-items-center p-3 sm:min-h-[18rem]">
                          <EmptyState
                            title="No commission records yet"
                            description="Commissions appear automatically after deliveries are marked delivered."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </Panel>
              )}

              {/* MY PROFILE & VEHICLE SECTION */}
              {section === 'profile' && (
                <Panel title="Rider Profile & Vehicle" icon="rider">
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-orange-100 text-2xl font-black text-orange-700 shadow-xs">
                        {(currentUser?.name || 'R').slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-black text-[#111c35]">{currentUser?.name}</h3>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                            Approved
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {currentUser?.custom_id || currentUser?.code || 'RID-PARTNER'} · Delivery Partner
                        </p>
                      </div>
                    </div>

                    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Email Address</dt>
                        <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.email || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Phone Number</dt>
                        <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.phone || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Vehicle Type</dt>
                        <dd className="mt-1 text-sm font-semibold text-[#111c35]">
                          {currentUser?.vehicleType || 'Motorcycle / Bike'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Registered Address
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.address || '—'}</dd>
                      </div>
                    </dl>
                  </div>
                </Panel>
              )}

              {section === 'dashboard' && (
                <>
                  <Panel
                    title="Incoming & Pending Orders"
                    icon="bag"
                    action={<span className="text-xs font-semibold text-slate-500">{assignedActive.length} requiring attention</span>}
                  >
                    {assignedActive.length === 0 ? (
                      <div className="p-5 sm:p-8">
                        <EmptyState
                          title="No incoming or pending orders"
                          description="Orders assigned to you that need attention will appear here."
                        />
                      </div>
                    ) : (
                      <div className="grid gap-4 p-4 lg:grid-cols-2">
                        {assignedActive.map((order) => (
                          <article key={order.code} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                              <div>
                                <h3 className="font-black text-[#111c35]">Order {order.code}</h3>
                                <p className="mt-1 text-xs text-slate-500">Order date: {formatDate(order.createdAt)}</p>
                              </div>
                              <StatusBadge status={order.status} />
                            </div>
                            <dl className="mt-3 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                              <div><dt className="text-xs text-slate-500">Restaurant</dt><dd className="font-semibold text-[#111c35]">{order.restaurantName || '—'}</dd></div>
                              <div><dt className="text-xs text-slate-500">Restaurant ID</dt><dd className="font-semibold text-[#111c35]">{order.restaurantPublicId || order.restaurantId}</dd></div>
                              <div><dt className="text-xs text-slate-500">Customer</dt><dd className="font-semibold text-[#111c35]">{order.customerName}</dd></div>
                              <div><dt className="text-xs text-slate-500">Customer ID</dt><dd className="font-semibold text-[#111c35]">{order.customerPublicId || order.customerId}</dd></div>
                              <div><dt className="text-xs text-slate-500">Pickup address</dt><dd className="font-semibold text-[#111c35]">{order.restaurantAddress || '—'}</dd></div>
                              <div><dt className="text-xs text-slate-500">Delivery address</dt><dd className="font-semibold text-[#111c35]">{order.address || '—'}</dd></div>
                            </dl>
                            <div className="mt-3 border-t border-slate-100 pt-3">
                              <p className="mb-1 text-xs font-semibold text-slate-500">Food items · {order.items.reduce((sum, item) => sum + Number(item.qty || 0), 0)} total</p>
                              <OrderItems items={order.items} />
                            </div>
                            {order.status === 'Ready for Pickup' && (
                              <button type="button" onClick={() => changeStatus(order.code, 'Picked Up')} disabled={busy === `${order.code}:Picked Up`} className="btn-primary mt-4 w-full">
                                {busy === `${order.code}:Picked Up` ? 'Updating…' : 'Pick Up Order'}
                              </button>
                            )}
                            {order.status === 'Picked Up' && (
                              <button type="button" onClick={() => changeStatus(order.code, 'On the Way')} disabled={busy === `${order.code}:On the Way`} className="btn-primary mt-4 w-full">
                                {busy === `${order.code}:On the Way` ? 'Updating…' : 'Start Delivery'}
                              </button>
                            )}
                            {order.status === 'On the Way' && (
                              <button type="button" onClick={() => changeStatus(order.code, 'Delivered')} disabled={busy === `${order.code}:Delivered`} className="btn-primary mt-4 w-full">
                                {busy === `${order.code}:Delivered` ? 'Updating…' : 'Mark as Delivered'}
                              </button>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel title="Recent Delivered Customers" icon="clock" action={<span className="text-xs font-semibold text-slate-500">{deliveredCustomers.length} deliveries</span>}>
                    <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row">
                      <div className="relative min-w-0 flex-1">
                        <input
                          value={deliveredSearch}
                          onChange={(event) => { setDeliveredSearch(event.target.value); setDeliveredPage(1); }}
                          className="input !py-2.5 pr-10"
                          placeholder="Search by Customer ID, Restaurant ID, or Order ID..."
                          aria-label="Search delivered customers"
                        />
                        {deliveredSearch && (
                          <button type="button" onClick={() => { setDeliveredSearch(''); setDeliveredPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 hover:text-slate-800" aria-label="Clear search">Clear</button>
                        )}
                      </div>
                    </div>
                    {deliveredCustomers.length === 0 ? (
                      <div className="p-5 sm:p-8">
                        <EmptyState
                          title={deliveredSearch ? 'No matching deliveries found' : 'No delivered customers yet'}
                          description={deliveredSearch ? 'Try another customer, restaurant, or order search.' : 'Customers from your completed deliveries will appear here.'}
                        />
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[1050px] text-left text-sm">
                            <thead className="bg-[#f4f6fb] text-[11px] font-extrabold uppercase tracking-wide text-[#44516b]">
                              <tr>
                                <th className="px-4 py-3">Customer ID</th><th className="px-4 py-3">Customer Name</th>
                                <th className="px-4 py-3">Restaurant ID</th><th className="px-4 py-3">Restaurant Name</th>
                                <th className="px-4 py-3">Food Items</th><th className="px-4 py-3">Quantity</th>
                                <th className="px-4 py-3">Order ID</th><th className="px-4 py-3">Delivery Date</th><th className="px-4 py-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {pagedDeliveredCustomers.map((order) => (
                                <tr key={order.code} className="hover:bg-slate-50/60">
                                  <td className="px-4 py-3.5 font-semibold">{order.customerPublicId || order.customerId}</td>
                                  <td className="px-4 py-3.5">{order.customerName}</td>
                                  <td className="px-4 py-3.5">{order.restaurantPublicId || order.restaurantId}</td>
                                  <td className="px-4 py-3.5">{order.restaurantName || '—'}</td>
                                  <td className="px-4 py-3.5">{order.items.map((item) => item.name).join(', ') || '—'}</td>
                                  <td className="px-4 py-3.5">{order.items.reduce((sum, item) => sum + Number(item.qty || 0), 0)}</td>
                                  <td className="px-4 py-3.5 font-bold">{order.code}</td>
                                  <td className="px-4 py-3.5">{formatDate(order.deliveredAt || order.updatedAt)}</td>
                                  <td className="px-4 py-3.5"><StatusBadge status="Delivered" /></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {deliveredPageCount > 1 && (
                          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                            <p className="text-xs text-slate-500">Page {deliveredPage} of {deliveredPageCount}</p>
                            <div className="flex gap-2">
                              <button type="button" className="btn-outline !px-3 !py-1.5 text-xs" disabled={deliveredPage === 1} onClick={() => setDeliveredPage((page) => page - 1)}>Previous</button>
                              <button type="button" className="btn-outline !px-3 !py-1.5 text-xs" disabled={deliveredPage === deliveredPageCount} onClick={() => setDeliveredPage((page) => page + 1)}>Next</button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </Panel>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
