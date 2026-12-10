import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList,
  Package,
  RefreshCw,
  ShoppingBasket,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sprout,
  Lock,
  Calendar,
  MapPin,
  IndianRupee,
} from 'lucide-react'
import { fetchMyOrders } from '../api/orders'
import { getImageUrl } from '../api/client'
import { formatCategoryLabel, formatPrice } from '../constants/catalog'
import { useAuth, useCart, useToast } from '../context/hooks'

const STATUS_STYLES = {
  Placed: 'border-sky-200 bg-sky-50 text-sky-800',
  Packing: 'border-amber-200 bg-amber-50 text-amber-800',
  'Out for Delivery': 'border-purple-200 bg-purple-50 text-purple-800',
  Delivered: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Cancelled: 'border-red-200 bg-red-50 text-red-700',
}

function formatOrderDate(iso) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export default function CustomerDashboardPage() {
  const { isUserAuthenticated, userToken, userProfile, logoutUser } = useAuth()
  const { itemCount } = useCart()
  const { showToast } = useToast()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    if (!userToken) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const list = await fetchMyOrders(userToken)
      setOrders(list)
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser()
        showToast('Your session expired. Please sign in again.', 'info')
      } else {
        setError(err.message || 'Failed to load order history')
      }
    } finally {
      setLoading(false)
    }
  }, [userToken, logoutUser, showToast])

  useEffect(() => {
    if (!isUserAuthenticated || !userToken) return
    let cancelled = false
    fetchMyOrders(userToken)
      .then((list) => {
        if (!cancelled) setOrders(list)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401 || err.status === 403) {
          logoutUser()
          showToast('Your session expired. Please sign in again.', 'info')
        } else {
          setError(err.message || 'Failed to load order history')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isUserAuthenticated, userToken, logoutUser, showToast])

  const stats = useMemo(() => {
    const totalSpent = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
    const totalItems = orders.reduce(
      (sum, o) => sum + (o.items || []).reduce((s, i) => s + (Number(i.quantity) || 0), 0),
      0
    )
    return {
      totalOrders: orders.length,
      totalSpent,
      totalItems,
    }
  }, [orders])

  if (!isUserAuthenticated) {
    return (
      <div className="mx-auto flex max-w-7xl flex-1 items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-stone-900">
            Sign in to view your dashboard
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Track your order history and check delivery status with your customer account.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/login"
              state={{ from: '/dashboard' }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-800"
            >
              <span>Sign In with Email OTP</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/register"
              state={{ from: '/dashboard' }}
              className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
            >
              Register New Account
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Store
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-extrabold text-white shadow-sm">
            {(userProfile?.name || userProfile?.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              Customer Dashboard
            </span>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              Welcome, {userProfile?.name || 'Customer'}
            </h1>
            <p className="text-xs text-stone-500">{userProfile?.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-50"
          >
            <ShoppingBasket className="h-3.5 w-3.5 text-emerald-700" />
            Basket ({itemCount})
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
          >
            <span>Shop Groceries</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Total Orders</span>
            <ClipboardList className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">{stats.totalOrders}</p>
        </div>
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Items Ordered</span>
            <Package className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">{stats.totalItems}</p>
        </div>
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Total Spent</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">
            {formatPrice(stats.totalSpent)}
          </p>
        </div>
      </div>

      {/* Order History Section */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900 sm:text-xl">Order History</h2>
            <p className="text-xs text-stone-500">
              All your past and active FreshBasket grocery orders
            </p>
          </div>
        </div>

        {loading && orders.length === 0 ? (
          <div className="mt-8 flex justify-center py-16 text-emerald-700">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              type="button"
              onClick={loadOrders}
              className="mt-3 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
            >
              Try Again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-stone-200 bg-white px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
              <ClipboardList className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-stone-900">No orders placed yet</h3>
            <p className="mt-1.5 max-w-sm text-sm text-stone-500">
              Once you add groceries to your basket and place an order, it will appear right here.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              <span>Browse Storefront</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {orders.map((order) => {
              const badgeClass =
                STATUS_STYLES[order.status] || 'border-stone-200 bg-stone-100 text-stone-700'
              return (
                <article
                  key={order._id}
                  className="overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-xs"
                >
                  {/* Order Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 bg-stone-50/70 px-6 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-stone-900 ring-1 ring-stone-200">
                        Order #{order._id.slice(-6).toUpperCase()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatOrderDate(order.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${badgeClass}`}
                      >
                        {order.status}
                      </span>
                      <span className="text-base font-extrabold text-stone-900">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-stone-100 px-6 py-2">
                    {(order.items || []).map((item, idx) => {
                      const imgUrl = getImageUrl(item.image)
                      return (
                        <div
                          key={`${order._id}-${item.product || idx}`}
                          className="flex items-center gap-4 py-3.5"
                        >
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-emerald-50 text-emerald-700/50">
                                <Sprout className="h-6 w-6" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-bold text-stone-900">
                                {item.name}
                              </h3>
                              {item.category && (
                                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                                  {formatCategoryLabel(item.category)}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-stone-500">
                              {formatPrice(item.price)} × {item.quantity}
                              {item.unit ? ` (${item.unit})` : ''}
                            </p>
                          </div>

                          <div className="shrink-0 text-right text-sm font-extrabold text-stone-900">
                            {formatPrice((Number(item.price) || 0) * (Number(item.quantity) || 0))}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Order Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 bg-stone-50/40 px-6 py-3 text-xs text-stone-500">
                    <div className="flex items-center gap-1.5">
                      {order.deliveryAddress ? (
                        <>
                          <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                          <span>
                            <strong className="text-stone-700">Delivered to:</strong>{' '}
                            {order.deliveryAddress}
                          </span>
                        </>
                      ) : (
                        <span>Standard doorstep delivery</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <span>Subtotal: {formatPrice(order.subtotal)}</span>
                      <span>
                        Delivery:{' '}
                        <strong className="text-emerald-700">
                          {order.deliveryFee === 0 ? 'FREE' : formatPrice(order.deliveryFee)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
