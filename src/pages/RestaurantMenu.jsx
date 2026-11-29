import { Link, useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import FoodCard from '../components/FoodCard';
import PageLoader from '../components/PageLoader';
import SmartImage from '../components/SmartImage';
import { useFoods } from '../context/FoodsContext';

export default function RestaurantMenu() {
  const { restaurantId } = useParams();
  const { foods, restaurants, loading, connectionSlow, error, load } = useFoods();
  const restaurant = restaurants.find((item) => String(item.userId ?? item.id) === String(restaurantId));
  const restaurantFoods = foods.filter((food) => String(food.restaurantId) === String(restaurant?.userId ?? restaurantId));

  if (loading) {
    return <div className="container-page py-12"><PageLoader label={connectionSlow ? 'Connecting to server, please wait...' : 'Loading restaurant menu…'} /></div>;
  }

  if (error) {
    return (
      <div className="container-page py-10">
        <div role="alert" className="card border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p className="font-bold">Could not load this restaurant</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={load} className="mt-3 font-bold underline">Try again</button>
        </div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container-page py-12">
        <EmptyState
          title="Restaurant not found"
          description="This restaurant may no longer be available. Browse the approved restaurants to choose another."
          action={<Link to="/restaurants" className="btn-primary">Browse restaurants</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <Link to="/restaurants" className="mb-5 inline-flex text-sm font-semibold text-brand-700 hover:underline">
        ← All restaurants
      </Link>

      <section className="card mb-8 overflow-hidden">
        <div className="grid sm:grid-cols-[220px_1fr]">
          {restaurant.logo ? (
            <SmartImage src={restaurant.logo} alt={restaurant.name} className="h-48 w-full object-cover sm:h-full sm:min-h-52" />
          ) : (
            <div className="grid h-48 place-items-center bg-brand-50 text-6xl font-black text-brand-600 sm:h-full sm:min-h-52">
              {restaurant.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-600">Restaurant menu</p>
                <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{restaurant.name}</h1>
                <p className="mt-2 text-sm text-slate-500">{restaurant.address || 'Address not provided'}</p>
              </div>
              <span className={`badge ${restaurant.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                {restaurant.isOpen ? 'Open for orders' : 'Closed'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-600">Only from this restaurant</p>
          <h2 className="section-title">{restaurant.name} Food Menu</h2>
        </div>
        <p className="muted">{restaurantFoods.length} dishes</p>
      </div>

      {restaurantFoods.length === 0 ? (
        <EmptyState title="No food items available yet" description="This restaurant's menu will appear here when items are added." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurantFoods.map((food) => <FoodCard key={food.id} food={food} showStockQuantity />)}
        </div>
      )}
    </div>
  );
}
