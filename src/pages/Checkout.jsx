import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import OrderItems from '../components/OrderItems';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useOrders } from '../context/OrdersContext';
import { useToast } from '../context/ToastContext';
import { money } from '../utils/format';
import { hasErrors, isPhone } from '../utils/validate';

const createCheckoutKey = () => {
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

export default function Checkout() {
  const { currentUser } = useAuth();
  const { items, subtotal, deliveryFee, total, count, clearCart } = useCart();
  const { placeOrder } = useOrders();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    address: currentUser?.address || '',
    note: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [idempotencyKey, setIdempotencyKey] = useState(createCheckoutKey);

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  if (!items.length) {
    return (
      <div className="container-page py-12">
        <EmptyState
          title="Nothing to check out"
          description="Your cart is empty. Add some dishes first."
          action={<Link to="/" className="btn-primary">Browse menu</Link>}
        />
      </div>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    const found = {};
    if (!form.name.trim()) found.name = 'Please enter the recipient name';
    if (!isPhone(form.phone)) found.phone = 'Enter a valid phone number';
    if (!form.address.trim()) found.address = 'Please enter the delivery address';
    setErrors(found);
    if (hasErrors(found)) return;

    setSubmitting(true);
    setServerError('');
    try {
      const order = await placeOrder({
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        note: form.note.trim(),
        paymentMethod,
        ...(paymentMethod !== 'COD' ? { idempotencyKey } : {}),
        items: items.map((item) => ({ foodId: item.food.id, qty: item.qty })),
      });
      clearCart();
      toast(paymentMethod === 'COD' ? 'Order placed successfully' : 'Demo payment successful · no real money was charged');
      navigate(`/order-success/${order.code}`, { replace: true, state: { order } });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-600">Almost there</p>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Checkout</h1>
        <p className="mt-1 text-sm text-slate-500">Confirm your delivery details and place the order.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {serverError}
            </div>
          )}

          <section className="card p-5">
            <h2 className="text-lg font-bold text-slate-900">Delivery details</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="name" className="label">Recipient name</label>
                <input id="name" className="input" value={form.name} onChange={update('name')} placeholder="Full name" />
                {errors.name && <p className="error-text">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="phone" className="label">Phone number</label>
                <input
                  id="phone"
                  type="tel"
                  className="input"
                  value={form.phone}
                  onChange={update('phone')}
                  placeholder="98XXXXXXXX"
                />
                {errors.phone && <p className="error-text">{errors.phone}</p>}
              </div>
              <div>
                <label htmlFor="address" className="label">Delivery address</label>
                <textarea
                  id="address"
                  rows="2"
                  className="input resize-none"
                  value={form.address}
                  onChange={update('address')}
                  placeholder="Street, area, city"
                />
                {errors.address && <p className="error-text">{errors.address}</p>}
              </div>
              <div>
                <label htmlFor="note" className="label">Order note (optional)</label>
                <textarea
                  id="note"
                  rows="2"
                  className="input resize-none"
                  value={form.note}
                  onChange={update('note')}
                  placeholder="Landmark, gate number or special instructions"
                />
              </div>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-bold text-slate-900">Payment method</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { value: 'COD', label: 'Cash on Delivery', detail: 'Pay the rider when your order arrives.' },
                { value: 'Demo bKash', label: 'Demo bKash', detail: 'Simulated payment · no real money.' },
                { value: 'Demo Nagad', label: 'Demo Nagad', detail: 'Simulated payment · no real money.' },
                { value: 'Demo Card', label: 'Demo Card', detail: 'Simulated payment · no real money.' },
              ].map((option) => {
                const selected = paymentMethod === option.value;
                return <button key={option.value} type="button" role="radio" aria-checked={selected} onClick={() => { if (paymentMethod !== option.value) setIdempotencyKey(createCheckoutKey()); setPaymentMethod(option.value); }} className={`flex min-h-[82px] items-start gap-3 rounded-xl border-2 p-3 text-left transition ${selected ? 'border-brand-500 bg-brand-50/60' : 'border-slate-200 bg-white hover:border-brand-200'}`}>
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${selected ? 'border-brand-600 bg-white' : 'border-slate-300 bg-white'}`}>{selected && <span className="h-2.5 w-2.5 rounded-full bg-brand-600"/>}</span>
                  <span><span className="block font-bold text-slate-900">{option.label}</span><span className="mt-0.5 block text-xs text-slate-500">{option.detail}</span></span>
                </button>;
              })}
            </div>
            {paymentMethod !== 'COD' && <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800">Demo only. The backend will calculate the final order total and record a simulated successful transaction. No real money is charged.</p>}
          </section>
        </div>

        <aside className="card sticky top-24 p-5">
          <h2 className="text-lg font-bold text-slate-900">Your order</h2>
          <p className="mt-1 text-xs text-slate-500">{count} item{count === 1 ? '' : 's'}</p>
          <div className="mt-3">
            <OrderItems
              items={items.map((item) => ({
                foodId: item.food.id,
                name: item.food.name,
                price: item.food.price,
                qty: item.qty,
              }))}
            />
          </div>
          <dl className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-semibold text-slate-800">{money(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Delivery fee</dt>
              <dd className="font-semibold text-slate-800">{money(deliveryFee)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
              <dt className="font-bold text-slate-900">Total</dt>
              <dd className="font-black text-slate-900">{money(total)}</dd>
            </div>
          </dl>
          <button type="submit" disabled={submitting} className="btn-primary mt-4 w-full">
            {submitting ? (paymentMethod === 'COD' ? 'Placing order…' : 'Processing demo payment…') : paymentMethod === 'COD' ? `Place order · ${money(total)}` : `Pay Now · ${money(total)}`}
          </button>
          <Link to="/cart" className="btn-outline mt-2 w-full">Back to cart</Link>
        </aside>
      </form>
    </div>
  );
}
