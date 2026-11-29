import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../All_Section_logo.png';
import EmptyState from '../components/EmptyState';
import OrderItems from '../components/OrderItems';
import PageLoader from '../components/PageLoader';
import SmartImage from '../components/SmartImage';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useFoods } from '../context/FoodsContext';
import { useOrders } from '../context/OrdersContext';
import { useToast } from '../context/ToastContext';
import { api } from '../utils/api';
import { CATEGORIES } from '../utils/constants';
import { formatDate, money } from '../utils/format';
import { readImageFile } from '../utils/image';

const NAV = [
  { id: 'dashboard', label: 'Overview', icon: 'grid' },
  { id: 'orders', label: 'Order Management', icon: 'cart' },
  { id: 'menu', label: 'Food Management', icon: 'food' },
  { id: 'inventory', label: 'Food Inventory', icon: 'box' },
  { id: 'payments', label: 'Payments & Transactions', icon: 'wallet' },
  { id: 'reports', label: 'Sales Reports', icon: 'chart' },
  { id: 'profile', label: 'Restaurant Profile', icon: 'store' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const BLANK_FORM = { name: '', description: '', price: '', category: CATEGORIES[0], stockQuantity: '' };
const ORDER_FILTERS = ['Active', 'Completed', 'All'];
const ACTIVE_STATUSES = ['Placed', 'Accepted', 'Ready for Pickup', 'Picked Up', 'On the Way'];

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
    cart: (
      <>
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </>
    ),
    food: (
      <>
        <path d="M18 2v20M14 2v6a4 4 0 0 0 4 4v10M6 2v7a3 3 0 0 0 6 0V2M9 2v20" />
      </>
    ),
    box: (
      <>
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h2" />
        <path d="M6 5V3h12v2" />
      </>
    ),
    chart: (
      <>
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </>
    ),
    store: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </>
    ),
    check: (
      <>
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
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
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),
    phone: (
      <>
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    plus: (
      <>
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </>
    ),
    edit: (
      <>
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </>
    ),
    trash: (
      <>
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    bird: (
      <path d="M16 4l-4 4-2-2-4 4 3 6 7-2 4-6-4-4z" />
    ),
    flame: (
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 17c1.38 0 2.5-1.12 2.5-2.5 0-1.63-1.04-2.73-1.6-3.32-.4-.42-.9-.42-1.3 0-.56.59-1.6 1.69-1.6 3.32zM12 2c.5 3 2.5 4.5 4.5 7.5 2.5 3.5 2 8-1 10.5-2.5 2-6.5 2-9 0-3-2.5-3.5-7-1-10.5C7.5 6.5 9.5 5 12 2z" />
    ),
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...common}>
      {shapes[name] || shapes.grid}
    </svg>
  );
}

function StatCard({ title, value, sub, icon, tone = 'blue', badge = 'Database', onClick }) {
  const toneMap = {
    blue: 'bg-blue-50 text-blue-600 ring-blue-100',
    orange: 'bg-orange-50 text-orange-600 ring-orange-100',
    green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    purple: 'bg-purple-50 text-purple-600 ring-purple-100',
    pink: 'bg-pink-50 text-pink-600 ring-pink-100',
    red: 'bg-red-50 text-red-600 ring-red-100',
    teal: 'bg-teal-50 text-teal-600 ring-teal-100',
  };
  const toneClass = toneMap[tone] || toneMap.blue;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-[0_5px_20px_rgba(19,37,74,0.04)] transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ${toneClass}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
        <span className="text-xs font-semibold text-slate-400">{badge}</span>
      </div>
      <p className="mt-4 text-2xl font-black tracking-tight text-[#111c35] sm:text-[28px]">{value}</p>
      <p className="mt-1 text-sm font-semibold text-slate-500">{title}</p>
      {sub && <p className="mt-1.5 text-xs text-slate-400">{sub}</p>}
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

export default function RestaurantDashboard() {
  const { currentUser, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const { foods, loading: foodsLoading, load, addFood, updateFood, deleteFood } = useFoods();
  const { orders, financialSummary, loading: ordersLoading, error: ordersError, refresh, updateStatus } = useOrders();
  const { toast } = useToast();

  const [section, setSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [orderFilter, setOrderFilter] = useState('Active');
  const [search, setSearch] = useState('');
  const [openBusy, setOpenBusy] = useState(false);
  const [orderBusy, setOrderBusy] = useState('');
  const [menuBusy, setMenuBusy] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [image, setImage] = useState('');
  const [imageChanged, setImageChanged] = useState(false);
  const [imageError, setImageError] = useState('');
  const [imageReading, setImageReading] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const myFoods = useMemo(() => {
    const restaurantIds = new Set(
      [currentUser?.id, currentUser?.userId, currentUser?.customId, currentUser?.code]
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map(String)
    );
    return foods.filter((food) => restaurantIds.has(String(food.restaurantId ?? '')));
  }, [foods, currentUser]);

  const visibleOrders = useMemo(() => {
    const matches = (order) =>
      !search.trim() ||
      [order.code, order.customerName, order.phone, order.address, order.restaurantName, order.payment].some((value) =>
        String(value || '').toLowerCase().includes(search.trim().toLowerCase())
      );
    if (orderFilter === 'Active') return orders.filter((order) => ACTIVE_STATUSES.includes(order.status) && matches(order));
    if (orderFilter === 'Completed') return orders.filter((order) => ['Delivered', 'Rejected'].includes(order.status) && matches(order));
    return orders.filter(matches);
  }, [orders, orderFilter, search]);

  const visibleFoods = useMemo(
    () =>
      myFoods.filter((food) =>
        !search.trim() ||
        [food.name, food.category, food.description].some((value) =>
          String(value || '').toLowerCase().includes(search.trim().toLowerCase())
        )
      ),
    [myFoods, search]
  );

  const pendingCount = orders.filter((order) => order.status === 'Placed').length;
  const preparingCount = orders.filter((order) => ['Accepted', 'Ready for Pickup'].includes(order.status)).length;
  const deliveredCount = orders.filter((order) => order.status === 'Delivered').length;
  const activeCount = orders.filter((order) => ACTIVE_STATUSES.includes(order.status)).length;
  const availableFoodsCount = myFoods.filter((food) => food.available).length;
  const totalStockQuantity = myFoods.every((food) => food.stockQuantity == null)
    ? 0
    : myFoods.reduce((sum, food) => sum + Number(food.stockQuantity || 0), 0);

  const bkashTotal = useMemo(() => {
    return orders
      .filter((o) => o.payment === 'Demo bKash' && o.paymentStatus === 'succeeded')
      .reduce((sum, o) => sum + Number(o.demoPayment?.amount || 0), 0);
  }, [orders]);

  const nagadTotal = useMemo(() => {
    return orders
      .filter((o) => o.payment === 'Demo Nagad' && o.paymentStatus === 'succeeded')
      .reduce((sum, o) => sum + Number(o.demoPayment?.amount || 0), 0);
  }, [orders]);

  const revenueSummaryLoading = ordersLoading || (!financialSummary && !ordersError);
  const netRevenueAvailable = financialSummary?.paymentLedgerAvailable
    && financialSummary?.commissionLedgerAvailable
    && Number.isFinite(Number(financialSummary?.netRevenue));

  const isOpen = Boolean(currentUser?.isOpen);

  const signOut = async () => {
    await logout();
    navigate('/restaurant/login', { replace: true });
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
            {pending ? 'We are reviewing your restaurant' : 'Your restaurant was not approved'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {pending
              ? 'Thank you for registering with Tripti. Our administrators are currently reviewing your kitchen details. You will be able to manage menus and accept orders once approved.'
              : 'Restaurant dashboard access is unavailable for this account. Please reach out to Tripti support.'}
          </p>
          <button onClick={signOut} className="btn-outline mt-6 !px-5 !py-2.5 text-xs font-bold">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const toggleOpen = async () => {
    setOpenBusy(true);
    try {
      await api.setOpen(!isOpen);
      await refreshUser();
      await load();
      toast(isOpen ? 'Your restaurant is now closed' : 'Your restaurant is now open');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setOpenBusy(false);
    }
  };

  const changeOrderStatus = async (code, status) => {
    setOrderBusy(`${code}:${status}`);
    try {
      await updateStatus(code, status);
      toast(`Order ${code} marked ${status.toLowerCase()}`);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setOrderBusy('');
    }
  };

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const resetForm = () => {
    setEditingId(null);
    setForm(BLANK_FORM);
    setImage('');
    setImageChanged(false);
    setImageError('');
    setFormErrors({});
    setFormError('');
  };

  const startEdit = (food) => {
    setEditingId(food.id);
    setForm({
      name: food.name,
      description: food.description,
      price: String(food.price),
      category: food.category,
      stockQuantity: food.stockQuantity ?? '',
    });
    setImage(food.image);
    setImageChanged(false);
    setImageError('');
    setFormErrors({});
    setFormError('');
    setSection('menu');
  };

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageError('');
    setImageReading(true);
    try {
      const data = await readImageFile(file);
      setImage(data);
      setImageChanged(true);
      setFormErrors((prev) => ({ ...prev, image: undefined }));
    } catch (error) {
      setImageError(error.message);
    } finally {
      setImageReading(false);
    }
  };

  const handleSaveFood = async (event) => {
    event.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = 'Enter a food name';
    if (!form.description.trim()) found.description = 'Enter a short description';
    if (!form.price || Number(form.price) <= 0) found.price = 'Enter a valid price';
    if (!form.category) found.category = 'Choose a category';
    if (!editingId && !image) found.image = 'Upload a JPG, PNG or WEBP photo under 2 MB';
    setFormErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      category: form.category,
      stockQuantity: form.stockQuantity === '' ? null : Number(form.stockQuantity),
    };
    if (!editingId || imageChanged) payload.image = image;

    setSaving(true);
    setFormError('');
    try {
      if (editingId) {
        await updateFood(editingId, payload);
        toast('Menu item updated');
      } else {
        await addFood(payload);
        toast('New item added to your menu');
      }
      resetForm();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (food) => {
    setMenuBusy(food.id);
    try {
      await updateFood(food.id, { available: !food.available });
      toast(`${food.name} is now ${food.available ? 'unavailable' : 'available'}`);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setMenuBusy(null);
    }
  };

  const handleDelete = async (food) => {
    if (!window.confirm(`Delete “${food.name}” from your menu?`)) return;
    setMenuBusy(food.id);
    try {
      await deleteFood(food.id);
      if (editingId === food.id) resetForm();
      toast('Menu item deleted');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setMenuBusy(null);
    }
  };

  const heading = NAV.find((item) => item.id === section)?.label || 'Overview';
  const restaurantName = currentUser?.restaurantName || currentUser?.name || 'Tripti Kitchen';
  const restaurantCustomId = currentUser?.custom_id || currentUser?.code || 'RES-20261124';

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
        {/* Top White Box Container Featuring the TRIPTI Logo */}
        <div className="p-3">
          <div className="flex h-[64px] items-center justify-between rounded-xl bg-white px-3 shadow-xs">
            <img src={logo} alt="TRIPTI" className="h-10 w-auto max-w-[170px] object-contain" />
            <button
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section Subheader */}
        <p className="px-5 pt-1 pb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Restaurant Panel
        </p>

        {/* Sidebar Nav Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map((item) => {
            const isActive = item.id === section;
            const badgeCount =
              item.id === 'orders' ? pendingCount : item.id === 'menu' ? myFoods.length : undefined;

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
                  <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-black text-white ${item.id === 'orders' ? 'bg-red-500' : 'bg-slate-700'}`}>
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
            <span>Logout</span>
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
                placeholder="Search orders, food, or payments..."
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
              {/* Restaurant Open / Closed Toggle */}
              <div className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/80 px-3 py-1.5 shadow-xs">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    isOpen ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-red-500 ring-4 ring-red-100'
                  }`}
                />
                <span className="hidden sm:inline text-xs font-bold text-slate-700">
                  {isOpen ? 'Open Now' : 'Closed'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOpen}
                  onClick={toggleOpen}
                  disabled={openBusy}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-60 ${
                    isOpen ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                  aria-label="Toggle restaurant open status"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                      isOpen ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="relative grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 transition"
                  title="New Orders"
                  aria-expanded={notificationsOpen}
                >
                  <Icon name="bell" className="h-5 w-5" />
                  {pendingCount > 0 && (
                    <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                      {pendingCount}
                    </span>
                  )}
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-40 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">
                        New Order Requests
                      </p>
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                        {pendingCount} pending
                      </span>
                    </div>
                    {pendingCount === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">No new orders waiting for response.</p>
                    ) : (
                      <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                        {orders
                          .filter((o) => o.status === 'Placed')
                          .slice(0, 5)
                          .map((order) => (
                            <button
                              key={order.code}
                              type="button"
                              onClick={() => {
                                setSection('orders');
                                setOrderFilter('Active');
                                setNotificationsOpen(false);
                              }}
                              className="flex w-full flex-col gap-0.5 rounded-lg p-2 text-left hover:bg-slate-50"
                            >
                              <span className="text-xs font-bold text-[#111c35]">{order.code}</span>
                              <span className="truncate text-[11px] text-slate-500">{order.customerName}</span>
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
                onClick={() => {
                  refresh();
                  load();
                }}
                disabled={ordersLoading || foodsLoading}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 transition disabled:animate-spin"
                title="Refresh dashboard"
              >
                <Icon
                  name="refresh"
                  className={`h-5 w-5 ${ordersLoading || foodsLoading ? 'animate-spin text-orange-600' : ''}`}
                />
              </button>

              {/* Profile on Top Right */}
              <div className="flex items-center gap-2.5">
                {currentUser?.logo ? (
                  <SmartImage
                    src={currentUser.logo}
                    alt={restaurantName}
                    className="h-10 w-10 rounded-full border border-slate-200 object-cover shadow-xs"
                  />
                ) : (
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-orange-500 text-lg font-black text-white shadow-xs">
                    {(restaurantName || 'R').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <p className="truncate text-sm font-extrabold text-[#111c35] max-w-36">{restaurantName}</p>
                  <p className="text-[11px] font-semibold text-slate-400">Restaurant Panel</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 space-y-6">
          {/* Welcome Banner (as in screenshot) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_20px_rgba(19,37,74,0.04)]">
            <div className="flex items-center gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-orange-50 text-3xl shadow-xs">
                🏪
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111c35]">
                  Welcome, {restaurantName}!
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-500">
                  Manage your restaurant efficiently
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 rounded-xl bg-orange-50/70 border border-orange-100 px-4 py-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Restaurant ID</p>
                <p className="text-sm font-black text-orange-950">{restaurantCustomId}</p>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {ordersError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
            >
              <span>{ordersError}</span>
              <button onClick={refresh} className="underline font-bold">
                Retry
              </button>
            </div>
          )}

          {/* Grid of Clean White Stats Cards (matching screenshot) */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Total Orders"
              value={orders.length}
              sub={`${deliveredCount} delivered · ${activeCount} in progress`}
              icon="cart"
              tone="blue"
              badge="Database"
              onClick={() => setSection('orders')}
            />
            <StatCard
              title="Pending Orders"
              value={pendingCount}
              sub={`${pendingCount} waiting for approval · ${preparingCount} cooking`}
              icon="clock"
              tone="orange"
              badge="Live"
              onClick={() => setSection('orders')}
            />
            <StatCard
              title="Net Restaurant Revenue"
              value={revenueSummaryLoading ? 'Loading…' : netRevenueAvailable ? money(financialSummary.netRevenue) : 'Unavailable'}
              sub={financialSummary?.uncommissionedDeliveredOrders > 0
                ? `${financialSummary.uncommissionedDeliveredOrders} delivered order(s) need rider commission reconciliation`
                : 'Delivered order value after rider commission'}
              icon="check"
              tone="green"
              badge="Database"
              onClick={() => setSection('reports')}
            />
            <StatCard
              title="COD Order Value"
              value={money(financialSummary?.codOrderValue || 0)}
              sub="Collection is not tracked"
              icon="wallet"
              tone="purple"
              badge="Database"
              onClick={() => setSection('payments')}
            />
            <StatCard
              title="bKash Payments"
              value={money(bkashTotal)}
              sub="Demo bKash online transactions"
              icon="bird"
              tone="pink"
              badge="Live"
              onClick={() => setSection('payments')}
            />
            <StatCard
              title="Nagad Payments"
              value={money(nagadTotal)}
              sub="Demo Nagad online transactions"
              icon="flame"
              tone="red"
              badge="Live"
              onClick={() => setSection('payments')}
            />
          </div>

          {/* Row of Secondary Stats: Available Foods & Inventory */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <StatCard
              title="Available Foods"
              value={availableFoodsCount}
              sub={`${myFoods.length} total menu items in catalog`}
              icon="food"
              tone="teal"
              badge="Live"
              onClick={() => setSection('menu')}
            />
            <StatCard
              title="Total Food Quantity"
              value={totalStockQuantity > 0 ? totalStockQuantity : 'Not set'}
              sub="Confirmed inventory units across all items"
              icon="box"
              tone="purple"
              badge="Database"
              onClick={() => setSection('inventory')}
            />
          </div>

          {/* DASHBOARD / OVERVIEW SECTION: Food Management (Left) & Recent Orders (Right) */}
          {section === 'dashboard' && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Left Column: Food Management Preview Card */}
              <Panel
                title="Food Management"
                icon="food"
                action={
                  <button
                    type="button"
                    onClick={() => setSection('menu')}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                  >
                    View All <Icon name="arrow" className="h-3 w-3" />
                  </button>
                }
              >
                <div className="p-4 space-y-3">
                  {myFoods.slice(0, 3).map((food) => (
                    <article
                      key={food.id}
                      className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-[#fbfcff] p-3 shadow-xs hover:border-orange-200 transition"
                    >
                      <SmartImage
                        src={food.image}
                        alt={food.name}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate font-bold text-sm text-[#111c35]">{food.name}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              food.available
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {food.available ? `Stock: ${food.stockQuantity ?? 'Available'}` : 'Unavailable'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-extrabold text-orange-600">{money(food.price)}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(food)}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition"
                          >
                            <Icon name="edit" className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(food)}
                            disabled={menuBusy === food.id}
                            className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100 transition disabled:opacity-50"
                          >
                            <Icon name="trash" className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}

                  {myFoods.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No menu items added yet. Click below to add your first dish.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setSection('menu');
                    }}
                    className="w-full rounded-xl border border-dashed border-orange-300 bg-orange-50/50 py-3 text-xs font-bold text-orange-700 hover:bg-orange-50 hover:border-orange-400 transition flex items-center justify-center gap-1.5"
                  >
                    <Icon name="plus" className="h-4 w-4" /> Add New Food
                  </button>
                </div>
              </Panel>

              {/* Right Column: Recent Orders Preview Card */}
              <Panel
                title="Recent Orders"
                icon="cart"
                action={
                  <button
                    type="button"
                    onClick={() => setSection('orders')}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                  >
                    View All <Icon name="arrow" className="h-3 w-3" />
                  </button>
                }
              >
                <div className="p-4 space-y-3">
                  {orders.slice(0, 5).map((order) => {
                    const statusColorMap = {
                      Placed: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
                      Accepted: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
                      'Ready for Pickup': 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
                      'Picked Up': 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
                      'On the Way': 'bg-orange-50 text-orange-700 ring-orange-200',
                      Delivered: 'bg-purple-50 text-purple-700 ring-1 ring-purple-200',
                      Rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
                    };

                    return (
                      <article
                        key={order.code}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#fbfcff] p-3 shadow-xs hover:border-orange-200 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base shrink-0">🍔</span>
                          <div className="min-w-0">
                            <p className="font-extrabold text-sm text-[#111c35] truncate">{order.code}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {order.customerName}
                              {order.riderName ? (
                                <span className="ml-1.5 font-bold text-emerald-700">
                                  · 🛵 {order.riderName}
                                </span>
                              ) : (
                                <span className="ml-1.5 font-medium text-slate-400">
                                  · 🛵 No rider
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              statusColorMap[order.status] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="font-black text-sm text-[#111c35]">{money(order.total)}</span>
                        </div>
                      </article>
                    );
                  })}

                  {orders.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No customer orders placed yet. Orders will appear here live.
                    </div>
                  )}
                </div>
              </Panel>
            </div>
          )}

          {/* LIVE ORDERS / ORDER MANAGEMENT VIEW */}
          {section === 'orders' && (
            <Panel
              title="Order Management"
              icon="cart"
              action={
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
                    {ORDER_FILTERS.map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setOrderFilter(filter)}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          orderFilter === filter
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={refresh}
                    disabled={ordersLoading}
                    className="text-xs font-bold text-orange-600 hover:underline"
                  >
                    Refresh
                  </button>
                </div>
              }
            >
              {ordersLoading && !orders.length ? (
                <PageLoader label="Loading restaurant orders…" />
              ) : visibleOrders.length === 0 ? (
                <div className="p-8 text-center">
                  <EmptyState
                    title={orders.length ? 'No orders in this filter' : 'No orders yet'}
                    description={
                      orders.length
                        ? 'Try switching to another tab or clearing search.'
                        : 'New orders placed by customers will appear here in real time.'
                    }
                  />
                </div>
              ) : (
                <div className="p-4 space-y-4">
                  {visibleOrders.map((order) => (
                    <article
                      key={order.code}
                      className="rounded-2xl border border-slate-200/90 bg-[#fbfcff] p-5 shadow-xs transition hover:border-orange-300"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-black tracking-tight text-[#111c35]">{order.code}</h3>
                            <StatusBadge status={order.status} />
                          </div>
                          <p className="mt-1 text-xs text-slate-400">Placed {formatDate(order.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {order.payment === 'COD' ? 'Cash on Delivery' : `${order.payment} · Online`}
                          </span>
                          <p className="text-lg font-black text-[#111c35]">{money(order.total)}</p>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 border-b border-slate-100 pb-4 lg:grid-cols-3 text-sm">
                        {/* Customer Information */}
                        <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-3.5">
                          <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                            <span>👤</span> Customer Details
                          </p>
                          <p className="mt-2 font-bold text-[#111c35] text-sm">{order.customerName}</p>
                          {order.phone && (
                            <a
                              href={`tel:${order.phone}`}
                              className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"
                            >
                              <Icon name="phone" className="h-3.5 w-3.5" /> Call ({order.phone})
                            </a>
                          )}
                          <p className="mt-1.5 text-xs text-slate-500 flex items-start gap-1">
                            <Icon name="pin" className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                            <span>{order.address}</span>
                          </p>
                          {order.note && (
                            <p className="mt-2.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                              Note: {order.note}
                            </p>
                          )}
                        </div>

                        {/* Assigned Rider Information */}
                        <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-3.5 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                                <span>🛵</span> Delivery Rider
                              </p>
                              {order.riderName ? (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                                  Assigned
                                </span>
                              ) : (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
                                  {order.status === 'Ready for Pickup' ? 'Waiting Pickup' : 'Not Assigned'}
                                </span>
                              )}
                            </div>

                            {order.riderName ? (
                              <div className="mt-2.5 space-y-2">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700 font-black text-sm">
                                    {order.riderName.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-extrabold text-[#111c35] text-sm truncate">{order.riderName}</p>
                                    <p className="text-[10px] font-semibold text-slate-400">
                                      {order.riderCode || `Rider #${order.riderId}`} · {order.riderVehicleType || 'Bike'}
                                    </p>
                                  </div>
                                </div>

                                {order.riderPhone && (
                                  <div className="pt-1">
                                    <a
                                      href={`tel:${order.riderPhone}`}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
                                    >
                                      <Icon name="phone" className="h-3.5 w-3.5" /> Call Rider ({order.riderPhone})
                                    </a>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="mt-2.5 text-xs">
                                <p className="font-bold text-slate-700">No rider assigned yet</p>
                                <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                                  {order.status === 'Ready for Pickup'
                                    ? 'Order is marked Ready for Pickup! Nearby delivery riders can accept and collect it.'
                                    : 'A delivery partner will be able to accept this order once you mark it "Ready for Pickup".'}
                                </p>
                              </div>
                            )}
                          </div>

                          {order.pickedUpAt && (
                            <p className="mt-2 pt-2 border-t border-slate-200/60 text-[10px] text-slate-400">
                              Picked up: {formatDate(order.pickedUpAt)}
                            </p>
                          )}
                        </div>

                        {/* Ordered Dishes */}
                        <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-3.5">
                          <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 mb-2 flex items-center gap-1.5">
                            <span>🍽️</span> Ordered Dishes
                          </p>
                          <OrderItems items={order.items} />
                        </div>
                      </div>

                      {(order.status === 'Placed' || order.status === 'Accepted') && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {order.status === 'Placed' && (
                            <>
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(order.code, 'Accepted')}
                                disabled={orderBusy === `${order.code}:Accepted`}
                                className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-700 transition disabled:opacity-50"
                              >
                                {orderBusy === `${order.code}:Accepted` ? 'Accepting…' : 'Accept Order'}
                              </button>
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(order.code, 'Rejected')}
                                disabled={orderBusy === `${order.code}:Rejected`}
                                className="rounded-xl border border-red-200 px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                              >
                                {orderBusy === `${order.code}:Rejected` ? 'Rejecting…' : 'Reject'}
                              </button>
                            </>
                          )}
                          {order.status === 'Accepted' && (
                            <button
                              type="button"
                              onClick={() => changeOrderStatus(order.code, 'Ready for Pickup')}
                              disabled={orderBusy === `${order.code}:Ready for Pickup`}
                              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition disabled:opacity-50"
                            >
                              {orderBusy === `${order.code}:Ready for Pickup` ? 'Updating…' : 'Mark Ready for Pickup'}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </Panel>
          )}

          {/* MENU MANAGEMENT (ADD / EDIT FOOD & MENU LIST) */}
          {section === 'menu' && (
            <div className="space-y-6">
              {/* Add / Edit Food Form Card */}
              <Panel
                title={editingId ? 'Edit Menu Item' : 'Add New Food Item'}
                icon="food"
                action={
                  editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel Edit
                    </button>
                  )
                }
              >
                <form onSubmit={handleSaveFood} noValidate className="p-5 space-y-4">
                  {formError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                      {formError}
                    </div>
                  )}

                  <div className="grid gap-5 md:grid-cols-[220px_1fr]">
                    <div>
                      <label htmlFor="food-image" className="label text-xs font-bold text-slate-700">
                        Food Photo
                      </label>
                      <div className="overflow-hidden rounded-xl border border-dashed border-slate-300">
                        {image ? (
                          <img src={image} alt="Food preview" className="h-36 w-full object-cover" />
                        ) : (
                          <div className="grid h-36 place-items-center bg-slate-50 text-xs text-slate-400">
                            No photo selected
                          </div>
                        )}
                      </div>
                      <input
                        id="food-image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImage}
                        className="mt-2 block w-full text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-orange-700"
                      />
                      <p className="mt-1 text-[11px] text-slate-400">JPG, PNG or WEBP · max 2 MB</p>
                      {imageReading && <p className="text-[11px] text-slate-400">Reading image…</p>}
                      {imageError && <p className="error-text">{imageError}</p>}
                      {formErrors.image && <p className="error-text">{formErrors.image}</p>}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor="food-name" className="label text-xs font-bold text-slate-700">
                          Food Name
                        </label>
                        <input
                          id="food-name"
                          className="input"
                          value={form.name}
                          onChange={update('name')}
                          placeholder="e.g. Chicken Burger"
                        />
                        {formErrors.name && <p className="error-text">{formErrors.name}</p>}
                      </div>

                      <div>
                        <label htmlFor="food-description" className="label text-xs font-bold text-slate-700">
                          Description
                        </label>
                        <textarea
                          id="food-description"
                          rows="2"
                          className="input resize-none"
                          value={form.description}
                          onChange={update('description')}
                          placeholder="What makes this dish special?"
                        />
                        {formErrors.description && <p className="error-text">{formErrors.description}</p>}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label htmlFor="food-price" className="label text-xs font-bold text-slate-700">
                            Price (BDT)
                          </label>
                          <input
                            id="food-price"
                            type="number"
                            min="1"
                            step="1"
                            className="input"
                            value={form.price}
                            onChange={update('price')}
                            placeholder="320"
                          />
                          {formErrors.price && <p className="error-text">{formErrors.price}</p>}
                        </div>

                        <div>
                          <label htmlFor="food-category" className="label text-xs font-bold text-slate-700">
                            Category
                          </label>
                          <select
                            id="food-category"
                            className="input"
                            value={form.category}
                            onChange={update('category')}
                          >
                            {CATEGORIES.map((category) => (
                              <option key={category} value={category}>
                                {category}
                              </option>
                            ))}
                          </select>
                          {formErrors.category && <p className="error-text">{formErrors.category}</p>}
                        </div>

                        <div>
                          <label htmlFor="food-stock" className="label text-xs font-bold text-slate-700">
                            Stock Quantity
                          </label>
                          <input
                            id="food-stock"
                            type="number"
                            min="0"
                            step="1"
                            className="input"
                            value={form.stockQuantity}
                            onChange={update('stockQuantity')}
                            placeholder="e.g. 50"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="submit"
                      disabled={saving || imageReading}
                      className="rounded-xl bg-orange-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-600/20 hover:bg-orange-700 transition disabled:opacity-50"
                    >
                      {saving ? 'Saving…' : editingId ? 'Update Item' : 'Add to Menu'}
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                    >
                      Clear Form
                    </button>
                  </div>
                </form>
              </Panel>

              {/* Full Menu Catalog Grid */}
              <Panel
                title="Your Menu Items"
                icon="food"
                action={
                  <span className="text-xs font-bold text-slate-500">
                    {myFoods.length} items ({availableFoodsCount} available)
                  </span>
                }
              >
                {foodsLoading && !myFoods.length ? (
                  <PageLoader label="Loading your menu…" />
                ) : visibleFoods.length === 0 ? (
                  <div className="p-8 text-center">
                    <EmptyState
                      title="Your menu is empty"
                      description="Add your first dish using the form above to display it to customers."
                    />
                  </div>
                ) : (
                  <div className="grid gap-3.5 p-4 sm:grid-cols-2">
                    {visibleFoods.map((food) => (
                      <article
                        key={food.id}
                        className="flex gap-3.5 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition hover:border-orange-300 hover:shadow-md"
                      >
                        <SmartImage
                          src={food.image}
                          alt={food.name}
                          className="h-24 w-24 shrink-0 rounded-xl object-cover"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="truncate font-bold text-sm text-[#111c35]">{food.name}</h3>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                  food.available ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {food.available ? 'Available' : 'Hidden'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-semibold text-slate-500">
                              {food.category} · <span className="font-bold text-orange-600">{money(food.price)}</span>
                            </p>
                            <p className="mt-1 line-clamp-1 text-xs text-slate-400">{food.description}</p>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                              Stock: {food.stockQuantity == null ? 'Not set' : food.stockQuantity}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 mt-2">
                            <button
                              type="button"
                              onClick={() => toggleAvailability(food)}
                              disabled={menuBusy === food.id}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition"
                            >
                              {food.available ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(food)}
                              className="rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-700 hover:bg-orange-100 transition"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(food)}
                              disabled={menuBusy === food.id}
                              className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100 transition"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          )}

          {/* FOOD INVENTORY VIEW */}
          {section === 'inventory' && (
            <Panel
              title="Food Inventory & Stock Levels"
              icon="box"
              action={
                <span className="text-xs font-bold text-slate-500">
                  Total Units: {totalStockQuantity > 0 ? totalStockQuantity : 'Uncounted'}
                </span>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-[#f4f6fb] text-[11px] font-extrabold uppercase tracking-wide text-[#44516b]">
                    <tr>
                      <th className="px-4 py-3">Food Item</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Stock Units</th>
                      <th className="px-4 py-3">Availability</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleFoods.map((food) => (
                      <tr key={food.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5 font-bold text-[#111c35] flex items-center gap-3">
                          <SmartImage src={food.image} alt={food.name} className="h-10 w-10 rounded-lg object-cover" />
                          <span>{food.name}</span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">{food.category}</td>
                        <td className="px-4 py-3.5 font-bold text-[#111c35]">{money(food.price)}</td>
                        <td className="px-4 py-3.5 font-semibold text-slate-700">
                          {food.stockQuantity == null ? (
                            <span className="text-slate-400">Not set</span>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold">
                              {food.stockQuantity} units
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              food.available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {food.available ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleAvailability(food)}
                            disabled={menuBusy === food.id}
                            className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                          >
                            {food.available ? 'Mark Out of Stock' : 'Mark In Stock'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {/* PAYMENTS & TRANSACTIONS VIEW */}
          {section === 'payments' && (
            <Panel title="Payments & Transactions" icon="wallet">
              <div className="p-5 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-xl bg-purple-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-purple-700">COD Order Value</p>
                    <p className="mt-1 text-2xl font-black text-purple-950">
                      {money(financialSummary?.codOrderValue || 0)}
                    </p>
                    <p className="mt-1 text-xs text-purple-700">Collection is not tracked</p>
                  </div>
                  <div className="rounded-xl bg-pink-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-pink-700">bKash Online</p>
                    <p className="mt-1 text-2xl font-black text-pink-950">{money(bkashTotal)}</p>
                    <p className="mt-1 text-xs text-pink-700">Recorded successful transactions</p>
                  </div>
                  <div className="rounded-xl bg-orange-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-orange-700">Nagad Online</p>
                    <p className="mt-1 text-2xl font-black text-orange-950">{money(nagadTotal)}</p>
                    <p className="mt-1 text-xs text-orange-700">Recorded successful transactions</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Total Customer Payments (Gross)</p>
                    <p className="mt-1 text-2xl font-black text-emerald-950">
                      {financialSummary?.demoPaymentLedgerAvailable ? money(financialSummary.demoPaidAmount) : 'Unavailable'}
                    </p>
                    <p className="mt-1 text-xs text-emerald-700">Recorded online payments; COD is untracked</p>
                  </div>
                </div>

                <div className="overflow-x-auto pt-2">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-[#f4f6fb] text-[11px] font-extrabold uppercase tracking-wide text-[#44516b]">
                      <tr>
                        <th className="px-4 py-3">Order ID</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Assigned Rider</th>
                        <th className="px-4 py-3">Method</th>
                        <th className="px-4 py-3">Payment / Order Amount</th>
                        <th className="px-4 py-3">Payment Status</th>
                        <th className="px-4 py-3">Order Status</th>
                        <th className="px-4 py-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((o) => (
                        <tr key={o.code} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-4 py-3.5 font-bold text-[#111c35]">{o.code}</td>
                          <td className="px-4 py-3.5 text-slate-700">{o.customerName}</td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            {o.riderName ? (
                              <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                                <span>🛵</span> {o.riderName}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">Not assigned</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-700">{o.payment}</td>
                          <td className="px-4 py-3.5 font-black text-[#111c35]">
                            {o.paymentStatus === 'succeeded'
                              ? money(o.demoPayment?.amount ?? o.total)
                              : o.payment === 'COD'
                                ? money(o.total)
                                : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                            {o.paymentStatus === 'succeeded'
                              ? 'Paid'
                              : o.paymentStatus === 'due_on_delivery'
                                ? 'COD · collection untracked'
                                : 'Not recorded'}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={o.status} />
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(o.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Panel>
          )}

          {/* SALES REPORTS VIEW */}
          {section === 'reports' && (
            <Panel title="Sales & Performance Reports" icon="chart">
              <div className="p-5 space-y-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Gross Delivered Revenue</p>
                    <p className="mt-1 text-2xl font-black text-emerald-950">
                      {revenueSummaryLoading
                        ? 'Loading…'
                        : financialSummary?.paymentLedgerAvailable && financialSummary.grossDeliveredRevenue != null
                          ? money(financialSummary.grossDeliveredRevenue)
                          : 'Unavailable'}
                    </p>
                    <p className="mt-1 text-xs text-emerald-700">Full customer order amounts for delivered orders</p>
                  </div>
                  <div className="rounded-xl bg-orange-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-orange-700">Rider Delivery Commission</p>
                    <p className="mt-1 text-2xl font-black text-orange-950">
                      {financialSummary?.paymentLedgerAvailable && financialSummary?.commissionLedgerAvailable
                        ? money(financialSummary.riderCommission)
                        : 'Unavailable'}
                    </p>
                    <p className="mt-1 text-xs text-orange-700">Same commission records credited to riders</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Restaurant Net Revenue</p>
                    <p className="mt-1 text-2xl font-black text-blue-950">{netRevenueAvailable ? money(financialSummary.netRevenue) : 'Unavailable'}</p>
                    <p className="mt-1 text-xs text-blue-700">Gross delivered revenue minus commission</p>
                  </div>
                </div>

                {financialSummary?.uncommissionedDeliveredOrders > 0 && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                    {financialSummary.uncommissionedDeliveredOrders} delivered paid order(s) have no matching rider commission transaction. Net revenue currently subtracts recorded commissions only; the missing rider assignment or commission needs reconciliation.
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-blue-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Delivered Orders</p>
                    <p className="mt-1 text-2xl font-black text-blue-950">{deliveredCount}</p>
                    <p className="mt-1 text-xs text-blue-700">Successfully completed</p>
                  </div>
                  <div className="rounded-xl bg-orange-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-orange-700">Total Orders Placed</p>
                    <p className="mt-1 text-2xl font-black text-orange-950">{orders.length}</p>
                    <p className="mt-1 text-xs text-orange-700">Lifetime volume</p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 bg-[#fbfcff]">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Order Distribution</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Orders placed through Tripti are dispatched directly to registered local riders as soon as you mark
                    them <b>Ready for Pickup</b>.
                  </p>
                </div>
              </div>
            </Panel>
          )}

          {/* RESTAURANT PROFILE & SETTINGS VIEW */}
          {(section === 'profile' || section === 'settings') && (
            <Panel title="Restaurant Profile & Settings" icon="store">
              <div className="p-5 space-y-5">
                <div className="flex items-center gap-4">
                  {currentUser?.logo ? (
                    <SmartImage
                      src={currentUser.logo}
                      alt={restaurantName}
                      className="h-16 w-16 rounded-2xl border border-slate-200 object-cover shadow-xs"
                    />
                  ) : (
                    <div className="grid h-16 w-16 place-items-center rounded-2xl bg-orange-100 text-2xl font-black text-orange-700 shadow-xs">
                      {(restaurantName || 'R').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-[#111c35]">{restaurantName}</h3>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                        {isOpen ? 'Open for Orders' : 'Currently Closed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">ID: {restaurantCustomId} · Partner Kitchen</p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Owner Name</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.name || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Email Address</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.email || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Contact Phone</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Kitchen Address</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#111c35]">{currentUser?.address || '—'}</dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
                  <b>Storefront Status:</b> Your restaurant is currently{' '}
                  <span className="font-bold">{isOpen ? 'OPEN' : 'CLOSED'}</span>. You can toggle this switch anytime from
                  the header to pause incoming orders during peak kitchen hours.
                </div>
              </div>
            </Panel>
          )}
        </main>
      </div>
    </div>
  );
}
