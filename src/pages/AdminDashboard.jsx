import { useCallback, useEffect, useState } from "react";
import PageLoader from "../components/PageLoader";
import UserAvatar from "../components/UserAvatar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../utils/api";
import { formatDate } from "../utils/format";

function RequestList({ title, items, type, busy, onReview, emptyText }) {
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500 sm:px-5">
          {emptyText}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-4 px-4 py-4 sm:px-5 md:flex-row md:items-center md:justify-between"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-900">
                  {type === "restaurant" ? item.business_name : item.name}
                </p>
                {type === "restaurant" && (
                  <p className="text-sm text-slate-600">Owner: {item.name}</p>
                )}
                <p className="mt-0.5 break-all text-sm text-slate-500">
                  {item.email} · {item.phone}
                </p>
                {type === "restaurant" ? (
                  <p className="text-sm text-slate-500">{item.address}</p>
                ) : (
                  <p className="text-sm text-slate-500">
                    Vehicle: {item.vehicle_type}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-400">
                  Submitted {formatDate(item.created_at)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy === `${type}:${item.id}`}
                  onClick={() => onReview(type, item.id, "approved")}
                >
                  {busy === `${type}:${item.id}` ? "Saving…" : "Approve"}
                </button>
                <button
                  type="button"
                  className="btn-outline border-red-200 text-red-700 hover:border-red-300 hover:text-red-800"
                  disabled={busy === `${type}:${item.id}`}
                  onClick={() => onReview(type, item.id, "rejected")}
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const loadQueue = useCallback(async () => {
    setError("");
    try {
      setQueue(await api.adminRequests());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const review = async (type, id, status) => {
    const key = `${type}:${id}`;
    setBusy(key);
    try {
      await api.reviewRequest(type, id, status);
      toast(`${type === "restaurant" ? "Restaurant" : "Rider"} ${status}`);
      await loadQueue();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy("");
    }
  };

  if (loading && !queue)
    return <PageLoader label="Loading approval requests…" />;

  return (
    <div className="container-page py-8 sm:py-10">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3.5">
          <UserAvatar
            user={currentUser}
            className="h-12 w-12 shrink-0 rounded-2xl shadow-xs"
            textClassName="text-lg font-black"
          />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
              Admin dashboard
            </p>
            <h1 className="mt-0.5 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Welcome, {currentUser?.name}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Review new partner applications for Tripti.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadQueue}
          className="btn-outline self-start sm:self-auto"
          disabled={loading}
        >
          Refresh requests
        </button>
      </header>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Pending restaurants
          </p>
          <p className="mt-1 text-3xl font-black text-slate-900">
            {queue?.pendingRestaurants ?? 0}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Pending riders
          </p>
          <p className="mt-1 text-3xl font-black text-slate-900">
            {queue?.pendingRiders ?? 0}
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Total foods
          </p>
          <p className="mt-1 text-3xl font-black text-slate-900">
            {queue?.totalFoods ?? 0}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Total restaurants
          </p>
          <p className="mt-1 text-3xl font-black text-slate-900">
            {queue?.totalRestaurants ?? 0}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Total riders
          </p>
          <p className="mt-1 text-3xl font-black text-slate-900">
            {queue?.totalRiders ?? 0}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <RequestList
          title="Restaurant requests"
          items={queue?.restaurants ?? []}
          type="restaurant"
          busy={busy}
          onReview={review}
          emptyText="No pending restaurant requests."
        />
        <RequestList
          title="Rider requests"
          items={queue?.riders ?? []}
          type="rider"
          busy={busy}
          onReview={review}
          emptyText="No pending rider requests."
        />
      </div>
    </div>
  );
}
