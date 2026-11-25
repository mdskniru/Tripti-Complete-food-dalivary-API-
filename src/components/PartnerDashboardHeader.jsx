import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UserAvatar from './UserAvatar';
import { useAuth } from '../context/AuthContext';

export default function PartnerDashboardHeader({ role, user, search, onSearch, notificationCount = 0, notificationLabel }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const name = role === 'rider' ? user?.name : (user?.restaurantName || user?.name);
  const placeholder = role === 'rider' ? 'Search orders, customer, or address...' : 'Search orders, foods, or payments...';

  const signOut = async () => {
    await logout();
    navigate(role === 'rider' ? '/rider/login' : '/restaurant/login', { replace: true });
  };

  return <header className="sticky top-16 z-40 border-b border-slate-200/70 bg-white/[0.82] shadow-[0_4px_18px_rgba(30,64,120,0.04)] backdrop-blur-2xl supports-[backdrop-filter]:bg-white/[0.76]">
    <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
      <form className="relative flex w-full max-w-[590px] items-center" onSubmit={(event) => event.preventDefault()} role="search">
        <svg className="absolute left-3.5 h-[18px] w-[18px] text-[#54709a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        <input value={search} onChange={(event) => onSearch(event.target.value)} className="h-10 w-full rounded-full border border-slate-200/90 bg-white/65 pl-11 pr-4 text-sm text-[#1b2b4a] outline-none placeholder:text-slate-400 focus:border-blue-300 focus:bg-white/90 focus:ring-4 focus:ring-blue-50" placeholder={placeholder} aria-label={placeholder}/>
      </form>
      <div className="relative ml-auto">
        <button type="button" onClick={() => { setNotificationsOpen((open) => !open); setMenuOpen(false); }} className="relative grid h-10 w-10 place-items-center rounded-full text-slate-600 hover:bg-blue-50" aria-label={`${notificationCount} notifications`} aria-expanded={notificationsOpen}>
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
          {notificationCount > 0 && <span className="absolute right-1 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">{notificationCount > 99 ? '99+' : notificationCount}</span>}
        </button>
        {notificationsOpen && <div className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"><p className="text-sm font-bold text-[#142544]">Notifications</p><p className="mt-1 text-xs text-slate-500">{notificationCount ? `${notificationCount} ${notificationLabel}` : 'You are all caught up.'}</p></div>}
      </div>
      <div className="relative">
        <button type="button" onClick={() => { setMenuOpen((open) => !open); setNotificationsOpen(false); }} className="flex items-center gap-2 rounded-full px-1.5 py-1.5 text-left hover:bg-blue-50" aria-expanded={menuOpen}>
          <UserAvatar user={user} className="h-9 w-9 rounded-full border border-slate-200 object-cover" textClassName="text-sm font-black"/>
          <span className="hidden min-w-[88px] sm:block"><span className="block max-w-32 truncate text-xs font-extrabold text-[#142544]">{name}</span><span className="mt-0.5 block text-[10px] font-medium text-slate-500">{role === 'rider' ? 'Rider Panel' : 'Restaurant Panel'}</span></span>
          <svg className="hidden h-3.5 w-3.5 text-slate-500 sm:block" viewBox="0 0 20 20" fill="currentColor"><path d="m5 7 5 5 5-5"/></svg>
        </button>
        {menuOpen && <div className="absolute right-0 top-12 z-50 min-w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-bold text-slate-800">{name}</p><p className="text-xs text-slate-500">{user?.email}</p></div><button type="button" onClick={signOut} className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700">Log out</button></div>}
      </div>
    </div>
  </header>;
}
