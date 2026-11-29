import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import SmartImage from '../components/SmartImage';
import { useFoods } from '../context/FoodsContext';

export default function Restaurants() {
  const { restaurants, loading, connectionSlow, error, load } = useFoods();
  const [query, setQuery] = useState('');
  const filteredRestaurants = useMemo(() => {
    const term = query.trim().toLowerCase();
    return restaurants.filter((restaurant) => restaurant.name.toLowerCase().includes(term));
  }, [restaurants, query]);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-600">Explore local kitchens</p>
          <h1 className="section-title">Restaurants on Tripti</h1>
          <p className="mt-1 text-sm text-slate-500">Choose a restaurant to see its menu.</p>
        </div>
        <p className="muted">{filteredRestaurants.length} restaurants</p>
      </div>

      <label className="mb-6 block">
        <span className="sr-only">Search restaurants</span>
        <input
          type="search"
          className="input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search restaurants by name"
        />
      </label>

      {error && (
        <div role="alert" className="card mb-5 border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">Could not load restaurants</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={load} className="mt-2 font-bold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <>
          {connectionSlow && <p role="status" className="mb-3 text-center text-sm font-semibold text-slate-500">Connecting to server, please wait...</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card h-56 animate-pulse bg-white" />
            ))}
          </div>
        </>
      ) : filteredRestaurants.length === 0 ? (
        <EmptyState
          title={query ? 'No restaurants match your search' : 'No restaurants available'}
          description={query ? 'Try searching with another restaurant name.' : 'Approved restaurants will appear here.'}
          action={query && <button type="button" className="btn-outline" onClick={() => setQuery('')}>Clear search</button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRestaurants.map((restaurant) => {
            const restaurantId = restaurant.userId ?? restaurant.id;
            return (
              <article key={restaurantId} className="card flex h-full flex-col overflow-hidden">
                <Link to={`/restaurants/${restaurantId}`} className="group block">
                  {restaurant.logo ? (
                    <SmartImage src={restaurant.logo} alt={restaurant.name} className="h-44 w-full object-cover transition group-hover:scale-[1.02]" />
                  ) : (
                    <div className="grid h-44 place-items-center bg-brand-50 text-5xl font-black text-brand-600">
                      {restaurant.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-slate-900">{restaurant.name}</h2>
                      <p className="mt-1 text-sm text-slate-500">{restaurant.address || 'Address not provided'}</p>
                    </div>
                    <span className={`badge shrink-0 ${restaurant.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                      {restaurant.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <Link to={`/restaurants/${restaurantId}`} className="btn-primary mt-4 w-full">
                    View Menu
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
