import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../All_Section_logo.png';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import SmartImage from '../components/SmartImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../utils/api';
import { formatDate, money } from '../utils/format';

const NAV = [
  { id: 'overview', label: 'Dashboard', icon: 'grid' },
  { id: 'customers', label: 'Customer Management', icon: 'rider' },
  { id: 'riders', label: 'Rider Management', icon: 'rider' },
  { id: 'restaurants', label: 'Restaurant Management', icon: 'store' },
  { id: 'foods', label: 'Food Management', icon: 'food' },
  { id: 'orders', label: 'Orders', icon: 'bag' },
  { id: 'deliveries', label: 'Deliveries', icon: 'truck' },
  { id: 'payments', label: 'Payments', icon: 'wallet' },
  { id: 'reports', label: 'Reports', icon: 'chart' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const ORDER_STATUSES = ['Placed', 'Accepted', 'Ready for Pickup', 'Picked Up', 'On the Way', 'Delivered', 'Rejected'];
const adminResponseCache = new Map();
const ADMIN_CACHE_LIMIT = 60;
const STATUS_STYLE = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-red-200',
  Placed: 'bg-amber-50 text-amber-700 ring-amber-200',
  Accepted: 'bg-blue-50 text-blue-700 ring-blue-200',
  'Ready for Pickup': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Picked Up': 'bg-sky-50 text-sky-700 ring-sky-200',
  'On the Way': 'bg-orange-50 text-orange-700 ring-orange-200',
  Delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-red-50 text-red-700 ring-red-200',
  Available: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Unavailable: 'bg-slate-100 text-slate-600 ring-slate-200',
};

function Icon({ name, className = 'h-5 w-5' }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const shapes = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    rider: <><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 11h2l3 3v4h-2M15 18h-3"/><circle cx="16" cy="18" r="1.5"/><circle cx="8" cy="18" r="1.5"/></>,
    store: <><path d="M3 10v10h18V10M2 10l2-7h16l2 7"/><path d="M2 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 2 2 0 0 0 2 0M9 20v-6h6v6"/></>,
    food: <><path d="M4 3v7M7 3v7M10 3v7M7 10v11M17 3c-2 2-3 5-3 8h3v10M17 3v8"/></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2M8 12v1M16 12v1"/></>,
    truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="19" r="1.7"/><circle cx="17.5" cy="19" r="1.7"/></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/><path d="M6 5V3h12v2"/></>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><path d="m3 8 6-5 5 4 7-5"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    reject: <><path d="M6 6l12 12M18 6 6 18"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...common}>{shapes[name] || shapes.grid}</svg>;
}

function Status({ value }) {
  const style = STATUS_STYLE[value] || 'bg-slate-100 text-slate-600 ring-slate-200';
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${style}`}>{value || 'Unknown'}</span>;
}

function Panel({ title, icon, action, children, className = '' }) {
  return <section className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_20px_rgba(19,37,74,0.04)] ${className}`}>
    <div className="flex min-h-[58px] items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
      <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight text-[#111c35]"><span className="text-orange-600"><Icon name={icon} /></span>{title}</h2>
      {action}
    </div>
    {children}
  </section>;
}

function MetricCard({ title, value, sub, icon, tone = 'orange', onClick }) {
  const toneClass = {
    orange: 'bg-orange-50 text-orange-600 ring-orange-100',
    blue: 'bg-blue-50 text-blue-600 ring-blue-100',
    green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    purple: 'bg-violet-50 text-violet-600 ring-violet-100',
  }[tone];
  return <button type="button" onClick={onClick} className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_5px_20px_rgba(19,37,74,0.04)] transition hover:-translate-y-0.5 hover:shadow-md sm:p-5">
    <div className="flex items-start justify-between gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ${toneClass}`}><Icon name={icon} /></span><span className="text-xs font-semibold text-slate-400">Database</span></div>
    <p className="mt-4 text-2xl font-black tracking-tight text-[#111c35] sm:text-[28px]">{value}</p>
    <p className="mt-1 text-sm font-semibold text-slate-500">{title}</p>
    {sub && <p className="mt-2 text-xs text-slate-400">{sub}</p>}
  </button>;
}

function CountBars({ rows, labelKey = 'day', valueKey = 'orders', monthly = false }) {
  const entries = rows || [];
  if (!entries.length) return <div className="grid h-44 place-items-center"><EmptyState title="No order records yet" description="Orders will appear here when customers place them." /></div>;
  const measure = valueKey === 'delivered' ? 'delivered orders' : 'orders';
  const max = Math.max(1, ...entries.map((row) => Number(row[valueKey] || 0)));
  const ticks = [...new Set([max, Math.ceil(max / 2), 0])];
  return <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2" role="img" aria-label={`${monthly ? 'Monthly' : entries.length === 12 ? 'Weekly' : 'Daily'} ${measure} from actual order records`}>
    <div className="flex h-44 flex-col justify-between pb-6 text-right text-[10px] font-semibold text-slate-400" aria-hidden="true">{ticks.map((tick) => <span key={tick}>{tick}</span>)}</div>
    <div className="relative flex h-44 items-end gap-2 border-b border-l border-slate-200 px-1 pb-0 pt-4 sm:gap-3">
    {ticks.slice(0, -1).map((tick) => <div key={`grid-${tick}`} className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-slate-100" style={{ bottom: `calc(1.5rem + ${(tick / max) * (100 - 17)}%)` }} aria-hidden="true"/>)}
    {entries.map((row) => {
      const value = Number(row[valueKey] || 0);
      const percent = value === 0 ? 1 : Math.max(4, Math.round((value / max) * 100));
      const date = row[labelKey] ? new Date(`${row[labelKey]}T12:00:00`) : null;
      const label = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en', monthly ? { month: 'short', year: '2-digit' } : { weekday: 'short', day: 'numeric' }) : row[labelKey];
      return <div key={row[labelKey]} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
        <div title={`${label}: ${value} ${measure}`} aria-label={`${label}: ${value} ${measure}`} className={`w-full max-w-10 rounded-t-md transition-colors ${value ? 'bg-gradient-to-t from-orange-600 to-orange-400 group-hover:from-orange-700 group-hover:to-orange-500' : 'bg-slate-300'}`} style={{ height: `${percent}%` }} />
        <span className="w-full truncate text-center text-[10px] font-semibold text-slate-500">{label}</span>
      </div>;
    })}
    </div>
  </div>;
}

function DemoPaidRange({ rows, available = true }) {
  if (!available) return <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">Demo payment ledger is not installed; paid totals are unavailable.</p>;
  const amount = (rows || []).reduce((sum, row) => sum + Number(row.demo_paid_amount || 0), 0);
  return <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">Demo Paid Amount in this period: {money(amount)} · simulated</p>;
}

function DataTable({ columns, rows, emptyTitle, emptyDescription, onRowClick, rowKey = 'id' }) {
  if (!rows?.length) return <div className="px-5 py-8"><EmptyState title={emptyTitle || 'No records found'} description={emptyDescription || 'Records from the database will appear here.'} /></div>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
    <thead className="bg-[#f4f6fb] text-[11px] font-extrabold uppercase tracking-wide text-[#44516b]"><tr>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr></thead>
    <tbody className="divide-y divide-slate-100">{rows.map((row, index) => <tr key={row[rowKey] ?? index} onClick={onRowClick ? () => onRowClick(row) : undefined} className={`${onRowClick ? 'cursor-pointer hover:bg-orange-50/40' : ''} transition-colors`}>
      {columns.map((column) => <td key={column.key} className="max-w-[280px] px-4 py-3.5 align-middle text-slate-700">{column.render ? column.render(row) : (row[column.key] ?? '—')}</td>)}
    </tr>)}</tbody>
  </table></div>;
}

function Pager({ pagination, onPage }) {
  if (!pagination || pagination.pages <= 1) return null;
  return <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500 sm:px-5">
    <span>{pagination.total} records · Page {pagination.page} of {pagination.pages}</span>
    <div className="flex gap-2"><button className="btn-outline !px-3 !py-1.5" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>Previous</button><button className="btn-outline !px-3 !py-1.5" disabled={pagination.page >= pagination.pages} onClick={() => onPage(pagination.page + 1)}>Next</button></div>
  </div>;
}

function SearchInput({ value, onChange, placeholder = 'Search records...' }) {
  return <div className="relative min-w-0 flex-1"><Icon name="search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input className="input !rounded-xl !py-2.5 !pl-9" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder}/></div>;
}

function Overview({ data, onSection, onReview, busy }) {
  const restaurants = data?.restaurants || [];
  const riders = data?.riders || [];
  const stats = data?.overview || {};
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      <MetricCard title="Total Customers" value={stats.totalCustomers ?? 0} sub={`${stats.orderingCustomers ?? 0} customers have orders; active state is not tracked`} icon="rider" tone="blue" onClick={() => onSection('customers')}/>
      <MetricCard title="Total Riders" value={stats.totalRiders ?? 0} sub={`${stats.approvedRiders ?? 0} approved · ${stats.pendingRiders ?? 0} pending`} icon="rider" tone="blue" onClick={() => onSection('riders')}/>
      <MetricCard title="Total Restaurants" value={stats.totalRestaurants ?? 0} sub={`${stats.approvedRestaurants ?? 0} approved · ${stats.pendingRestaurants ?? 0} pending`} icon="store" tone="orange" onClick={() => onSection('restaurants')}/>
      <MetricCard title="Total Foods" value={stats.totalFoods ?? 0} sub={`${stats.availableFoods ?? 0} available · approval not tracked`} icon="food" tone="green" onClick={() => onSection('foods')}/>
      <MetricCard title="Total Order Value" value={money(stats.totalOrderValue)} sub="Placed order totals · payment collection not tracked" icon="wallet" tone="purple" onClick={() => onSection('payments')}/>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
      <Panel title="Rider Approval Requests" icon="rider" action={<button className="btn-outline !px-3 !py-2 text-xs" onClick={() => onSection('riders')}>View all <Icon name="arrow" className="h-3.5 w-3.5"/></button>}>
        <DataTable rows={riders} columns={[
          { key: 'name', label: 'Rider' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'vehicle_type', label: 'Vehicle' }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }, { key: 'actions', label: 'Action', render: (row) => <ApprovalActions row={row} section="riders" busy={busy} onReview={onReview}/> },
        ]} emptyTitle="No pending rider requests" emptyDescription="New requests will appear here after rider signup." />
      </Panel>
      <Panel title="Restaurant Approval Requests" icon="store" action={<button className="btn-outline !px-3 !py-2 text-xs" onClick={() => onSection('restaurants')}>View all <Icon name="arrow" className="h-3.5 w-3.5"/></button>}>
        <DataTable rows={restaurants} columns={[
          { key: 'business_name', label: 'Restaurant' }, { key: 'address', label: 'Address' }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }, { key: 'actions', label: 'Action', render: (row) => <ApprovalActions row={row} section="restaurants" busy={busy} onReview={onReview}/> },
        ]} emptyTitle="No pending restaurant requests" emptyDescription="New requests will appear here after restaurant signup." />
      </Panel>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
      <Panel title="Order & Delivery Overview" icon="bag" action={<button className="btn-outline !px-3 !py-2 text-xs" onClick={() => onSection('orders')}>View orders <Icon name="arrow" className="h-3.5 w-3.5"/></button>}>
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {[
            ['Total Orders', stats.totalOrders ?? 0], ['Delivered', stats.deliveredOrders ?? 0], ['Pending Deliveries', stats.pendingDeliveries ?? 0], ['Items Delivered', stats.deliveredFoodQuantity ?? 0],
          ].map(([label, value]) => <div key={label} className="rounded-xl bg-[#f6f8fc] p-3"><p className="text-xl font-black text-[#111c35]">{value}</p><p className="mt-1 text-xs font-semibold text-slate-500">{label}</p></div>)}
        </div>
        <div className="px-4 pb-4"><p className="mb-1 text-xs font-bold text-slate-500">Orders over the past 7 days</p><CountBars rows={stats.weeklyOrders} valueKey="orders"/></div>
      </Panel>
      <Panel title="Payment Summary" icon="wallet" action={<button className="btn-outline !px-3 !py-2 text-xs" onClick={() => onSection('payments')}>Details <Icon name="arrow" className="h-3.5 w-3.5"/></button>}>
        <div className="space-y-3 p-4">
          <div className="rounded-xl bg-violet-50 p-4"><p className="text-xs font-semibold text-violet-700">Demo Paid Amount · simulated</p><p className="mt-1 text-2xl font-black text-violet-950">{stats.demoPaymentLedgerAvailable ? money(stats.demoPaidAmount) : 'Unavailable'}</p><p className="mt-1 text-xs text-violet-700">{stats.demoPaymentLedgerAvailable ? `${stats.demoPaidCount || 0} successful demo transactions` : 'Apply the approved demo payment migration to track payments'}</p></div>
          <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-[#f6f8fc] p-3"><p className="text-[11px] font-semibold text-slate-500">COD order amount</p><p className="mt-1 text-lg font-black text-[#111c35]">{money(stats.codOrderValue)}</p></div><div className="rounded-xl bg-[#f6f8fc] p-3"><p className="text-[11px] font-semibold text-slate-500">Total order value</p><p className="mt-1 text-lg font-black text-[#111c35]">{money(stats.totalOrderValue)}</p></div></div>
          <p className="text-xs text-slate-400">COD collection is not tracked. Order value is counted once; demo-paid amount is shown separately.</p>
        </div>
      </Panel>
    </div>
  </div>;
}

function ApprovalActions({ row, section, busy, onReview }) {
  if (row.status !== 'pending') return null;
  const type = section === 'riders' ? 'rider' : 'restaurant';
  const key = `${type}:${row.id}`;
  return <div className="flex gap-1.5">
    <button title="Approve registration" className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-50" disabled={busy === key} onClick={(event) => { event.stopPropagation(); onReview(type, row.id, 'approved'); }}><Icon name="check" className="h-4 w-4"/></button>
    <button title="Reject registration" className="grid h-8 w-8 place-items-center rounded-lg bg-red-600 text-white transition hover:bg-red-700 disabled:opacity-50" disabled={busy === key} onClick={(event) => { event.stopPropagation(); onReview(type, row.id, 'rejected'); }}><Icon name="reject" className="h-4 w-4"/></button>
  </div>;
}

function RiderDetails({ rider }) {
  if (!rider) return <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">Select a rider to view their full profile and real delivery totals.</div>;
  const details = [
    ['Rider ID', rider.public_id || rider.id], ['Email', rider.email], ['Phone', rider.phone], ['Address', rider.address || 'Not provided'], ['Vehicle', rider.vehicle_type || 'Not provided'], ['Account status', 'Not tracked by database'], ['Registered', formatDate(rider.created_at)],
  ];
  return <Panel title="Rider Profile" icon="rider">
    <div className="flex items-start gap-3 p-4"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-100 text-lg font-black text-orange-700">{(rider.name || 'R').slice(0, 1).toUpperCase()}</div><div className="min-w-0"><p className="font-extrabold text-[#111c35]">{rider.name}</p><p className="mt-1"><Status value={rider.status}/></p></div></div>
    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-slate-100 p-4 sm:grid-cols-2">{details.map(([label, value]) => <div key={label}><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-700">{value}</dd></div>)}</dl>
    <div className="grid grid-cols-3 gap-2 border-t border-slate-100 p-4">{[['Assigned', rider.assigned_orders], ['Picked up', rider.picked_up_orders], ['Delivered', rider.delivered_orders]].map(([label, value]) => <div key={label} className="rounded-xl bg-[#f5f7fb] p-3 text-center"><p className="text-xl font-black text-[#111c35]">{Number(value || 0)}</p><p className="mt-1 text-[10px] font-bold text-slate-500">{label}</p></div>)}</div>
  </Panel>;
}

function RecordSection({ section, data, page, setPage, status, setStatus, query, setQuery, payment, setPayment, restaurantFilter, setRestaurantFilter, busy, onReview, onAvailability, selectedRider, setSelectedRider, selectedCustomer, setSelectedCustomer, currentUser }) {
  const rows = data?.items || [];
  const approvalColumns = [
    { key: 'public_id', label: 'ID' }, { key: 'name', label: section === 'restaurants' ? 'Restaurant' : 'Rider', render: (row) => <div className="flex items-center gap-2.5">{section === 'restaurants' && row.logo ? <img src={row.logo} alt="" className="h-9 w-9 rounded-lg object-cover"/> : section === 'riders' ? <span className="grid h-9 w-9 place-items-center rounded-full bg-orange-100 font-bold text-orange-700">{(row.name || 'R').slice(0, 1).toUpperCase()}</span> : null}<span className="font-bold text-[#111c35]">{row.name}</span></div> },
    { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' },
    ...(section === 'restaurants' ? [{ key: 'address', label: 'Address' }, { key: 'food_count', label: 'Foods' }, { key: 'order_count', label: 'Orders' }, { key: 'order_value', label: 'Sales', render: (row) => money(row.order_value) }, { key: 'delivered_count', label: 'Delivered' }] : [{ key: 'vehicle_type', label: 'Vehicle' }, { key: 'address', label: 'Address' }, { key: 'assigned_orders', label: 'Assigned' }, { key: 'picked_up_orders', label: 'Picked up' }, { key: 'delivered_orders', label: 'Delivered' }]),
    { key: 'created_at', label: 'Registered', render: (row) => formatDate(row.created_at) },
    { key: 'status', label: 'Approval', render: (row) => <Status value={row.status}/> },
    { key: 'actions', label: 'Action', render: (row) => <ApprovalActions row={row} section={section} busy={busy} onReview={onReview}/> },
  ];

  if (section === 'customers') return <div className="grid items-start gap-4 2xl:grid-cols-[1.25fr_.75fr]"><Panel title="Registered Customers" icon="rider"><div className="border-b border-slate-100 p-4"><SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Name, email, phone or customer ID"/></div><DataTable rows={rows} columns={[{ key: 'public_id', label: 'Customer ID' }, { key: 'name', label: 'Name', render: (row) => <span className="font-bold text-[#111c35]">{row.name}</span> }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'order_count', label: 'Orders' }, { key: 'order_value', label: 'Order value', render: (row) => money(row.order_value) }, { key: 'created_at', label: 'Registered', render: (row) => formatDate(row.created_at) }]} onRowClick={(row) => setSelectedCustomer(row.id)} emptyTitle="No customers match" emptyDescription="Registered customer accounts will appear here."/><Pager pagination={data?.pagination} onPage={setPage}/></Panel><Panel title="Customer Details & Order History" icon="rider">{data?.selected ? <><div className="space-y-1 p-4"><p className="font-extrabold text-[#111c35]">{data.selected.name}</p><p className="text-sm text-slate-500">{data.selected.public_id} | {data.selected.email}</p><p className="text-sm text-slate-500">{data.selected.phone} | {data.selected.address || 'No address recorded'}</p><p className="text-xs text-slate-400">Registered {formatDate(data.selected.created_at)}</p></div><DataTable rows={data.orderHistory || []} rowKey="code" columns={[{ key: 'code', label: 'Order' }, { key: 'total', label: 'Amount', render: (row) => money(row.total) }, { key: 'payment', label: 'Payment' }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }, { key: 'created_at', label: 'Date', render: (row) => formatDate(row.created_at) }]} emptyTitle="No order history" emptyDescription="This customer has not placed an order."/></> : <div className="grid min-h-48 place-items-center p-6 text-center text-sm text-slate-500">Select a customer to view profile and order history.</div>}</Panel></div>;

  if (section === 'riders') return <div className="grid items-start gap-4 2xl:grid-cols-[1.35fr_.65fr]">
    <Panel title="Registered Riders" icon="rider">
      <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row">
        <SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Name, email, phone or rider ID"/>
        <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="input !w-auto !min-w-36 !py-2.5"><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
      </div>
      <DataTable rows={rows} columns={approvalColumns} onRowClick={(row) => setSelectedRider(row.id)} emptyTitle="No riders match" emptyDescription="Try another search or status filter."/>
      <Pager pagination={data?.pagination} onPage={setPage}/>
    </Panel>
    <RiderDetails rider={rows.find((rider) => rider.id === selectedRider) || data?.selected || null}/>
  </div>;

  if (section === 'restaurants') return <Panel title="Registered Restaurants" icon="store">
    <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row"><SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Restaurant name, email or ID"/><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="input !w-auto !min-w-36 !py-2.5"><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div>
    <DataTable rows={rows} columns={approvalColumns} emptyTitle="No restaurants match" emptyDescription="Try another search or status filter."/><Pager pagination={data?.pagination} onPage={setPage}/>
  </Panel>;

  if (section === 'foods') return <div className="space-y-4">
    <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"><b>Approval is not part of the current food schema.</b> Food records have an availability flag only. This page shows that real value and does not treat it as approval or add approval actions.</div>
    <Panel title="Food Inventory" icon="food">
      <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row"><SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search food or restaurant"/><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="input !w-auto !min-w-40 !py-2.5"><option value="">All availability</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select><select value={restaurantFilter} onChange={(event) => { setRestaurantFilter(event.target.value); setPage(1); }} className="input !w-auto !min-w-40 !py-2.5"><option value="">All restaurants</option>{(data?.restaurantOptions || []).map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></div>
      <DataTable rows={rows} columns={[
        { key: 'image', label: 'Image', render: (row) => <SmartImage src={row.image} alt={row.name} className="h-12 w-14 rounded-lg object-cover"/> },
        { key: 'name', label: 'Food', render: (row) => <div><p className="font-bold text-[#111c35]">{row.name}</p><p className="text-xs text-slate-400">{row.category}</p></div> },
        { key: 'restaurant_name', label: 'Restaurant' }, { key: 'price', label: 'Price', render: (row) => money(row.price) }, { key: 'available', label: 'Availability', render: (row) => <Status value={Number(row.available) === 1 ? 'Available' : 'Unavailable'}/> }, { key: 'actions', label: 'Action', render: (row) => <button className="btn-outline !px-3 !py-1.5 text-xs" disabled={busy === `food:${row.id}`} onClick={() => onAvailability(row)}>{Number(row.available) === 1 ? 'Deactivate' : 'Activate'}</button> }, { key: 'created_at', label: 'Added', render: (row) => formatDate(row.created_at) },
      ]} emptyTitle="No food records match" emptyDescription="Menu records created by restaurants will appear here."/><Pager pagination={data?.pagination} onPage={setPage}/>
    </Panel>
  </div>;

  if (section === 'orders' || section === 'deliveries') return <Panel title={section === 'orders' ? 'All Orders' : 'Delivery Tracking'} icon={section === 'orders' ? 'bag' : 'truck'}>
    <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row"><SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Order ID, customer, restaurant or rider"/><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="input !w-auto !min-w-44 !py-2.5"><option value="">All order statuses</option>{ORDER_STATUSES.map((value) => <option key={value}>{value}</option>)}</select></div>
    <DataTable rows={rows} columns={[
      { key: 'code', label: 'Order ID', render: (row) => <span className="font-bold text-[#111c35]">{row.code}</span> }, { key: 'customer_name', label: 'Customer' }, { key: 'restaurant_name', label: 'Restaurant' }, { key: 'rider_name', label: 'Rider' }, { key: 'items', label: 'Food items', render: (row) => <span title={row.items || ''} className="line-clamp-2">{row.items || '—'}</span> }, { key: 'quantity', label: 'Qty' }, { key: 'total', label: 'Amount', render: (row) => money(row.total) }, { key: 'payment', label: 'Payment' }, { key: 'status', label: 'Status', render: (row) => <Status value={row.status}/> }, { key: 'created_at', label: 'Order date', render: (row) => formatDate(row.created_at) },
    ]} emptyTitle="No orders match" emptyDescription="Order records will appear here when orders are placed."/><Pager pagination={data?.pagination} onPage={setPage}/>
    <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">Order status is read-only here. Restaurants and riders continue to manage status through their existing workflows.</p>
  </Panel>;

  if (section === 'payments') return <div className="space-y-4">
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"><b>Demo online payments are simulated, not real money.</b> Successful demo transactions have a unique ledger record. COD cash collection remains untracked; its value is never labeled collected. {!data?.demoPaymentLedgerAvailable && <span className="block font-bold">The demo payment ledger is unavailable; demo paid totals and transaction records are unavailable.</span>}</div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(data?.paymentMethods || []).map((item) => <div key={item.payment} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{item.payment === 'COD' ? 'COD order value' : `${item.payment} order value`}</p><p className="mt-2 text-2xl font-black text-[#111c35]">{money(item.order_value)}</p><p className="mt-1 text-sm text-slate-500">{item.order_count} orders</p>{item.payment !== 'COD' && <p className="mt-2 text-xs font-bold text-violet-700">Demo paid: {data?.demoPaymentLedgerAvailable ? money(item.demo_paid_amount) : 'Unavailable'}</p>}{item.payment === 'COD' && <p className="mt-2 text-xs text-amber-700">Collection untracked</p>}</div>)}</div>
    <Panel title="Payment Method Records" icon="wallet"><div className="border-b border-slate-100 p-4"><div className="flex flex-col gap-2 sm:flex-row"><SearchInput value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Order ID, customer or restaurant"/><select value={payment} onChange={(event) => { setPayment(event.target.value); setPage(1); }} className="input !w-auto !min-w-44 !py-2.5"><option value="">All payment methods</option><option value="COD">Cash on Delivery</option><option value="Demo bKash">Demo bKash</option><option value="Demo Nagad">Demo Nagad</option><option value="Demo Card">Demo Card</option></select></div></div><DataTable rows={rows} columns={[
      { key: 'code', label: 'Order ID' }, { key: 'customer_name', label: 'Customer' }, { key: 'restaurant_name', label: 'Restaurant' }, { key: 'payment', label: 'Method' }, { key: 'total', label: 'Order amount', render: (row) => money(row.total) }, { key: 'payment_status', label: 'Payment status', render: (row) => <Status value={row.payment_status === 'succeeded' ? 'Demo Paid' : row.payment_status === 'due_on_delivery' ? 'COD Due' : 'Not recorded'}/> }, { key: 'demo_paid_amount', label: 'Demo paid amount', render: (row) => row.payment_status === 'succeeded' ? money(row.demo_paid_amount) : '—' }, { key: 'transaction_id', label: 'Transaction ID', render: (row) => row.transaction_id || '—' }, { key: 'payment_date', label: 'Payment date', render: (row) => row.payment_date ? formatDate(row.payment_date) : '—' }, { key: 'created_at', label: 'Order date', render: (row) => formatDate(row.created_at) },
    ]} emptyTitle="No payment method records" emptyDescription="Payment method values from orders will appear here."/><Pager pagination={data?.pagination} onPage={setPage}/></Panel>
  </div>;

  if (section === 'reports') return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><div className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-violet-700">Demo Paid Amount</p><p className="mt-1 text-xl font-black text-violet-950">{data?.financialSummary?.demoPaymentLedgerAvailable ? money(data.financialSummary.demoPaidAmount) : 'Unavailable'}</p><p className="text-xs text-violet-700">Simulated only</p></div><div className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">COD order amount</p><p className="mt-1 text-xl font-black text-slate-900">{money(data?.financialSummary?.codOrderValue)}</p><p className="text-xs text-amber-700">Collection untracked</p></div><div className="card p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total order value</p><p className="mt-1 text-xl font-black text-slate-900">{money(data?.financialSummary?.orderValue)}</p><p className="text-xs text-slate-500">Non-rejected orders counted once</p></div></div><div className="grid gap-4 xl:grid-cols-2">
    <Panel title="Daily Orders · Past 7 Days" icon="chart"><div className="p-4"><CountBars rows={data?.dailyOrders} labelKey="period" valueKey="orders"/><DemoPaidRange rows={data?.dailyOrders} available={data?.financialSummary?.demoPaymentLedgerAvailable}/></div></Panel>
    <Panel title="Weekly Orders · Past 12 Weeks" icon="chart"><div className="p-4"><CountBars rows={data?.weeklyOrders} labelKey="period" valueKey="orders"/><DemoPaidRange rows={data?.weeklyOrders} available={data?.financialSummary?.demoPaymentLedgerAvailable}/></div></Panel>
    <Panel title="Monthly Orders · Past 12 Months" icon="chart"><div className="p-4"><CountBars rows={data?.monthlyOrders} labelKey="period" valueKey="orders" monthly/><DemoPaidRange rows={data?.monthlyOrders} available={data?.financialSummary?.demoPaymentLedgerAvailable}/></div></Panel>
    <Panel title="Daily Delivered Orders · Past 7 Days" icon="truck"><div className="p-4"><CountBars rows={data?.dailyDeliveredOrders} labelKey="period" valueKey="delivered"/></div><p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">Counts use currently delivered orders grouped by their last update date. The database does not keep delivery status history.</p></Panel>
    <Panel title="Restaurant Performance" icon="store"><DataTable rows={data?.restaurantPerformance || []} columns={[{ key: 'name', label: 'Restaurant' }, { key: 'orders', label: 'Orders' }, { key: 'delivered', label: 'Delivered' }]}/></Panel>
    <Panel title="Rider Performance" icon="rider"><DataTable rows={data?.riderPerformance || []} columns={[{ key: 'name', label: 'Rider' }, { key: 'assigned', label: 'Assigned' }, { key: 'delivered', label: 'Delivered' }]}/></Panel>
    <Panel title="Payment Method Comparison" icon="wallet" className="xl:col-span-2"><div className="grid gap-3 p-4 sm:grid-cols-2">{(data?.paymentMethods || []).map((item) => <div key={item.payment} className="rounded-xl bg-[#f5f7fb] p-4"><p className="font-bold text-[#111c35]">{item.payment}</p><p className="mt-1 text-sm text-slate-500">{item.order_count} orders · {money(item.order_value)} order value</p>{item.payment !== 'COD' && <p className="mt-1 text-xs font-bold text-violet-700">Demo paid: {data?.financialSummary?.demoPaymentLedgerAvailable ? money(item.demo_paid_amount) : 'Unavailable'}</p>}</div>)}{!data?.paymentMethods?.length && <EmptyState title="No payment records" description="Payment methods from placed orders will appear here."/>}</div><p className="border-t border-slate-100 px-4 py-3 text-xs text-amber-700">Demo payments are simulated. COD order value is not evidence that cash was collected.</p></Panel>
  </div></div>;

  if (section === 'settings') return <Panel title="Admin Account & Data Coverage" icon="settings"><div className="space-y-4 p-5"><div><p className="text-xs font-bold uppercase tracking-wide text-slate-400">Signed in as</p><p className="mt-1 font-bold text-[#111c35]">{currentUser?.name || 'Administrator'}</p><p className="text-sm text-slate-500">{currentUser?.email || ''}</p></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><b>Current data limitations</b><ul className="ml-5 mt-2 list-disc"><li>Food approval: no approval status column.</li><li>COD collection confirmation is not stored.</li><li>Demo online payments are simulated and do not represent real deposits.</li><li>Delivery records have current order status and timestamps, but no status history.</li></ul></div></div></Panel>;

  return null;
}

export default function AdminDashboard() {
  const { currentUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [section, setSection] = useState('overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState(null);
  const [selectedRider, setSelectedRider] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('');
  const [payment, setPayment] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dataKey, setDataKey] = useState('');
  const requestId = useRef(0);

  const params = useMemo(() => {
    const next = section === 'overview' || section === 'reports' || section === 'settings'
      ? {}
      : { page, limit: 10, q: query, status };
    if (section === 'riders' && selectedRider) next.id = selectedRider;
    if (section === 'customers' && selectedCustomer) next.id = selectedCustomer;
    if (section === 'foods' && restaurantFilter) next.restaurant = restaurantFilter;
    if (section === 'payments' && payment) next.payment = payment;
    return next;
  }, [section, page, query, status, selectedRider, selectedCustomer, restaurantFilter, payment]);
  const cacheKey = JSON.stringify([currentUser?.id || currentUser?.email || 'admin', section, params]);

  const load = useCallback(async (quiet = false) => {
    const currentRequest = ++requestId.current;
    const cached = adminResponseCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setDataKey(cacheKey);
      setLoading(false);
    } else if (!quiet) {
      setLoading(true);
      setDataKey('');
    }
    setRefreshing(Boolean(cached) || quiet);
    setError('');
    try {
      const result = await api.adminDashboard(section, params);
      if (!result || typeof result !== 'object' || Array.isArray(result)) {
        throw new Error('The admin API returned an incomplete dashboard response. Check the PHP backend and API configuration.');
      }
      const overviewKey = JSON.stringify([currentUser?.id || currentUser?.email || 'admin', 'overview', {}]);
      const previousOverview = adminResponseCache.get(overviewKey)?.overview || cached?.overview || {};
      const overview = result.overview
        ? { ...previousOverview, ...result.overview }
        : (Object.keys(previousOverview).length ? previousOverview : undefined);
      const updated = overview ? { ...result, overview } : result;
      adminResponseCache.delete(cacheKey);
      adminResponseCache.set(cacheKey, updated);
      while (adminResponseCache.size > ADMIN_CACHE_LIMIT) {
        adminResponseCache.delete(adminResponseCache.keys().next().value);
      }
      if (currentRequest === requestId.current) {
        setData(updated);
        setDataKey(cacheKey);
      }
    } catch (err) {
      if (currentRequest === requestId.current && !cached) {
        setError(err.message || 'Could not load admin dashboard data.');
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [cacheKey, currentUser?.id, currentUser?.email, section, params]);

  useEffect(() => { load(); }, [load]);

  const visibleData = dataKey === cacheKey ? data : adminResponseCache.get(cacheKey) || null;

  const switchSection = (next) => {
    setSection(next);
    setPage(1);
    setStatus('');
    setQuery('');
    setRestaurantFilter('');
    setPayment('');
    setGlobalResults(null);
    if (next !== 'customers') setSelectedCustomer('');
    setSidebarOpen(false);
  };

  const review = async (type, id, nextStatus) => {
    const action = nextStatus === 'approved' ? 'approve' : 'reject';
    const label = type === 'rider' ? 'rider' : 'restaurant';
    if (!window.confirm(`Are you sure you want to ${action} this ${label} registration?`)) return;
    const key = `${type}:${id}`;
    setBusy(key);
    try {
      await api.reviewRequest(type, id, nextStatus);
      toast(`${label[0].toUpperCase()}${label.slice(1)} ${nextStatus}`);
      const identity = currentUser?.id || currentUser?.email || 'admin';
      const overviewKey = JSON.stringify([identity, 'overview', {}]);
      const refreshOverview = api.adminDashboard('overview').then((result) => {
        if (!result?.overview) return;
        for (const [key, cached] of adminResponseCache) {
          if (JSON.parse(key)[0] === identity) adminResponseCache.set(key, { ...cached, overview: result.overview });
        }
        adminResponseCache.set(overviewKey, result);
        setData((previous) => previous ? { ...previous, overview: result.overview } : previous);
      }).catch(() => {});
      await Promise.all([load(true), refreshOverview]);
    } catch (err) {
      toast(err.message || `Could not ${action} ${label}.`, 'error');
    } finally {
      setBusy('');
    }
  };

  const toggleFoodAvailability = async (food) => {
    const next = !Boolean(Number(food.available));
    if (!window.confirm(`${next ? 'Activate' : 'Deactivate'} ${food.name}?`)) return;
    setBusy(`food:${food.id}`);
    try {
      await api.setFoodAvailability(food.id, next);
      toast(`Food ${next ? 'activated' : 'deactivated'}`);
      await load(true);
    } catch (err) {
      toast(err.message || 'Could not update food availability.', 'error');
    } finally {
      setBusy('');
    }
  };

  const searchAll = async (event) => {
    event.preventDefault();
    if (!globalQuery.trim()) { setGlobalResults(null); return; }
    try {
      const result = await api.adminDashboard('search', { q: globalQuery.trim() });
      setGlobalResults(result.results);
    } catch (err) {
      toast(err.message || 'Search failed.', 'error');
    }
  };

  const globalCount = useMemo(() => Object.values(globalResults || {}).reduce((sum, rows) => sum + rows.length, 0), [globalResults]);

  const signOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const heading = NAV.find((item) => item.id === section)?.label || 'Dashboard';
  if (!visibleData && (loading || !error)) return <PageLoader label="Loading admin data…"/>;

  return <div className="min-h-screen bg-[#f4f6fb] text-[#111c35]">
    {sidebarOpen && <button className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}/>}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col bg-[#111c35] text-white shadow-xl transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-[82px] items-center justify-between border-b border-white/10 px-5"><img src={logo} alt="Tripti Food Delivery" className="h-[62px] w-[145px] object-contain object-left"/><button className="rounded-lg p-2 text-white/80 hover:bg-white/10 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><Icon name="close"/></button></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">{NAV.map((item) => {
        const active = item.id === section;
        const count = item.id === 'riders' ? visibleData?.overview?.pendingRiders : item.id === 'restaurants' ? visibleData?.overview?.pendingRestaurants : undefined;
        return <button key={item.id} onClick={() => switchSection(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] font-bold transition ${active ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-950/20' : 'text-slate-300 hover:bg-white/8 hover:text-white'}`}><Icon name={item.icon} className="h-[18px] w-[18px] shrink-0"/><span className="flex-1">{item.label}</span>{count > 0 && <span className="min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] text-white">{count}</span>}</button>;
      })}</nav>
      <div className="mx-4 border-t border-white/15 py-3"><button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold text-slate-300 hover:bg-white/8 hover:text-white"><Icon name="logout"/>Log out</button></div>
    </aside>

    <div className="min-h-screen lg:pl-[250px]">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button className="rounded-lg p-2 text-[#263754] hover:bg-slate-100 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Icon name="menu"/></button>
          <form className="relative flex max-w-[590px] flex-1 items-center" onSubmit={searchAll}><Icon name="search" className="absolute left-3.5 h-5 w-5 text-[#293d62]"/><input value={globalQuery} onChange={(event) => setGlobalQuery(event.target.value)} onFocus={() => globalResults && setGlobalResults(globalResults)} className="h-10 w-full rounded-full border border-slate-200 bg-[#fbfcff] pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-50" placeholder="Search riders, restaurants, foods, orders..."/><button className="sr-only">Search</button>
            {globalResults && <div className="absolute left-0 right-0 top-12 z-30 max-h-[70vh] overflow-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"><div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-slate-500"><span>{globalCount} matching records</span><button type="button" onClick={() => setGlobalResults(null)} aria-label="Close search"><Icon name="close" className="h-4 w-4"/></button></div>{globalCount === 0 ? <p className="p-3 text-sm text-slate-500">No matches found.</p> : Object.entries(globalResults).map(([key, matches]) => matches.length > 0 && <div key={key} className="mb-2"><p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-orange-600">{key}</p>{matches.map((item) => <button key={`${key}-${item.id}`} type="button" onClick={() => { switchSection(key); setQuery(item.name || item.id); if (key === 'customers') setSelectedCustomer(item.id); setGlobalResults(null); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-50"><span className="font-semibold text-[#111c35]">{item.name || item.id}</span><span className="truncate text-xs text-slate-400">{item.detail}</span></button>)}</div>)}</div>}
          </form>
        <div className="relative ml-auto"><button onClick={() => setNotificationsOpen((open) => !open)} className="relative grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100" title="Approval notifications" aria-expanded={notificationsOpen}><Icon name="bell"/><span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">{Number(visibleData?.overview?.pendingRiders || 0) + Number(visibleData?.overview?.pendingRestaurants || 0)}</span></button>{notificationsOpen && <div className="absolute right-0 top-12 z-40 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"><p className="px-2 py-1 text-xs font-extrabold uppercase tracking-wide text-slate-400">Pending approvals</p><button onClick={() => { switchSection('riders'); setStatus('pending'); setNotificationsOpen(false); }} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-slate-50"><span>Rider registrations</span><Status value={String(visibleData?.overview?.pendingRiders || 0)}/></button><button onClick={() => { switchSection('restaurants'); setStatus('pending'); setNotificationsOpen(false); }} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-slate-50"><span>Restaurant registrations</span><Status value={String(visibleData?.overview?.pendingRestaurants || 0)}/></button><p className="px-3 pb-2 pt-1 text-[11px] leading-5 text-slate-400">Food approval requests are unavailable because the database has no food approval status.</p></div>}</div>
          <button onClick={() => load(true)} disabled={refreshing} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 disabled:animate-spin" title="Refresh dashboard"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2"/></svg></button>
          <div className="hidden items-center gap-2.5 sm:flex"><div className="grid h-10 w-10 place-items-center rounded-full bg-orange-500 text-lg font-black text-white">{(currentUser?.name || 'A').slice(0, 1).toUpperCase()}</div><div className="max-w-36"><p className="truncate text-sm font-extrabold">{currentUser?.name || 'Admin'}</p><p className="text-[11px] font-semibold text-slate-400">Administrator</p></div></div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-100 text-orange-600"><Icon name={NAV.find((item) => item.id === section)?.icon || 'grid'} className="h-6 w-6"/></span><div><h1 className="text-xl font-black tracking-tight sm:text-2xl">{section === 'overview' ? 'Admin Dashboard' : heading}</h1><p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{section === 'overview' ? 'Manage riders, restaurants, foods and orders from here.' : `Review and search real ${heading.toLowerCase()} records.`}</p></div></div></div><div className="flex items-center gap-2 rounded-full bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-800"><Icon name="calendar" className="h-4 w-4"/><span>{new Date().toLocaleDateString('en-BD', { dateStyle: 'medium' })}</span></div></div>

        {error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"><span>{error}</span><button onClick={() => load()} className="underline">Retry</button></div>}
        {loading && visibleData && <div className="mb-4 rounded-lg bg-orange-50 px-4 py-2 text-xs font-semibold text-orange-800">Refreshing live data…</div>}
        {!visibleData && error ? <div className="rounded-2xl border border-red-200 bg-white p-8 text-center"><p className="font-bold text-red-800">Admin data could not be loaded.</p><p className="mt-2 text-sm text-slate-600">{error}</p><button className="btn-primary mt-4" onClick={() => load()}>Retry</button></div> : section === 'overview' ? <Overview data={visibleData} onSection={switchSection} onReview={review} busy={busy}/> : <RecordSection section={section} data={visibleData} page={page} setPage={setPage} status={status} setStatus={setStatus} query={query} setQuery={setQuery} payment={payment} setPayment={setPayment} restaurantFilter={restaurantFilter} setRestaurantFilter={setRestaurantFilter} busy={busy} onReview={review} onAvailability={toggleFoodAvailability} selectedRider={selectedRider} setSelectedRider={setSelectedRider} selectedCustomer={selectedCustomer} setSelectedCustomer={setSelectedCustomer} currentUser={currentUser}/>}
      </main>
    </div>
  </div>;
}
