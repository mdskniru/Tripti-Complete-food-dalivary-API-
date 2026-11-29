import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, foodImageUrl } from '../utils/api';

const FoodsContext = createContext(null);
export const useFoods = () => useContext(FoodsContext);

export function FoodsProvider({ children }) {
  const [foods, setFoods] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connectionSlow, setConnectionSlow] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setConnectionSlow(false);
    try {
      const data = await api.catalog({ onSlow: () => setConnectionSlow(true) });
      setFoods(data.foods || []);
      setRestaurants(data.restaurants || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setConnectionSlow(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addFood = async (payload) => {
    const { food } = await api.addFood(payload);
    const lightweightFood = { ...food, image: foodImageUrl(food.id) };
    setFoods((prev) => [...prev, lightweightFood]);
    return lightweightFood;
  };

  const updateFood = async (id, patch) => {
    const { food } = await api.updateFood({ id, ...patch });
    const lightweightFood = { ...food, image: foodImageUrl(food.id) };
    setFoods((prev) => prev.map((item) => (item.id === id ? lightweightFood : item)));
    return lightweightFood;
  };

  const deleteFood = async (id) => {
    await api.deleteFood(id);
    setFoods((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <FoodsContext.Provider value={{ foods, restaurants, loading, connectionSlow, error, load, addFood, updateFood, deleteFood }}>
      {children}
    </FoodsContext.Provider>
  );
}
