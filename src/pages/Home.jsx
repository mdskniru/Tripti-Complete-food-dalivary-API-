import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import EmptyState from '../components/EmptyState';
import { useFoods } from '../context/FoodsContext';
import { CATEGORIES } from '../utils/constants';

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" strokeLinecap="round" />
    </svg>
  );
}

function DishIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M4 3v7m4-7v7M6 3v18M16 3c-2 2-3 5-3 8h6V3m-3 8v10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeliveryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-7 w-7">
      <path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z" strokeLinejoin="round" />
      <circle cx="7.5" cy="19" r="1.8" />
      <circle cx="18" cy="19" r="1.8" />
      <path d="M17 11v3h4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-5 w-5">
      <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="card overflow-hidden">
          <div className="skeleton h-40 rounded-none" />
          <div className="space-y-2 p-4">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-9 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { foods, loading, connectionSlow, error, load } = useFoods();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return foods.filter((food) => {
      const matchesCategory = category === 'All' || food.category === category;
      const haystack = `${food.name} ${food.restaurantName} ${food.category} ${food.description}`.toLowerCase();
      return matchesCategory && (!search || haystack.includes(search));
    });
  }, [foods, query, category]);

  return (
    <main className="bg-white">
      <section className="container-page pb-7 pt-5 sm:pb-9 sm:pt-7">
        <label className="flex h-14 items-center gap-3 rounded-full border border-slate-200 bg-white px-4 text-slate-400 shadow-sm transition focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-50 sm:h-[68px] sm:px-6">
          <SearchIcon />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            placeholder="Search dishes or restaurants"
            className="min-w-0 flex-1 bg-transparent text-base text-slate-800 outline-none placeholder:text-slate-400 sm:text-lg"
            aria-label="Search dishes or restaurants"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-full px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
            >
              Clear
            </button>
          )}
        </label>

        <div className="mt-5 flex items-center divide-x divide-slate-200 sm:mt-6">
          <div className="flex min-w-0 flex-1 items-center gap-3 pr-3 sm:gap-4 sm:pr-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-brand-600 sm:h-[62px] sm:w-[62px]">
              <DishIcon />
            </span>
            <span className="text-sm font-bold text-slate-900 sm:text-base">{foods.length} dishes on the menu</span>
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-3 sm:gap-4 sm:pl-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 sm:h-[62px] sm:w-[62px]">
              <DeliveryIcon />
            </span>
            <span className="text-sm font-bold text-slate-900 sm:text-base">Cash on Delivery</span>
          </div>
        </div>
      </section>

      <section className="container-page pb-10 pt-1 sm:pb-12">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-brand-600">Explore the menu</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">What are you craving?</h1>
          </div>
          <Link to="/restaurants" className="mb-1 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 sm:text-base">
            See all <ArrowIcon />
          </Link>
        </div>

        <div className="-mx-4 mb-6 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-2 sm:gap-3">
            {['All', ...CATEGORIES].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className={`rounded-full border px-5 py-2.5 text-sm font-bold transition sm:px-6 sm:py-3 sm:text-base ${
                  category === item
                    ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{category === 'All' ? 'Menu' : category}</h2>
          <p className="muted">{filtered.length} dishes</p>
        </div>

        {error && (
          <div className="card mb-6 border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <p className="font-bold">Could not load the menu</p>
            <p className="mt-1">{error}</p>
            <button type="button" onClick={load} className="btn-outline mt-3" disabled={loading}>
              {loading ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        )}

        {loading ? (
          <>
            {connectionSlow && <p role="status" className="mb-3 text-center text-sm font-semibold text-slate-500">Connecting to server, please wait...</p>}
            <SkeletonGrid />
          </>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No dishes found"
            description="Try a different search term or category."
            action={
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((food) => (
              <FoodCard key={food.id} food={food} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
