import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PlusCircle,
  Upload,
  Package,
  Sprout,
  Search,
  LogOut,
  Loader2,
  X,
  RefreshCw,
  ShieldCheck,
  Pencil,
  ClipboardList,
  IndianRupee,
  User,
  Calendar,
  MapPin,
} from 'lucide-react'
import { createProduct, fetchProducts } from '../api/products'
import { fetchAdminOrders, updateAdminOrderStatus } from '../api/orders'
import { getImageUrl } from '../api/client'
import {
  CATEGORIES,
  UNITS,
  formatCategoryLabel,
  formatPrice,
  getCategoryStyle,
} from '../constants/catalog'
import { useAuth, useToast } from '../context/hooks'
import EditProductModal from '../components/EditProductModal'

const INITIAL_FORM = {
  name: '',
  desc: '',
  price: '',
  category: 'vegetables',
  unit: '1kg',
}

const ORDER_STATUSES = ['Placed', 'Packing', 'Out for Delivery', 'Delivered', 'Cancelled']

const STATUS_BADGE = {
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

export default function AdminDashboardPage() {
  const { adminToken, adminProfile, logoutAdmin } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState('inventory') // 'inventory' | 'orders'
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [updatingOrderId, setUpdatingOrderId] = useState('')

  const [form, setForm] = useState(INITIAL_FORM)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const [editingProduct, setEditingProduct] = useState(null)
  const [inventorySearch, setInventorySearch] = useState('')
  const [inventoryCategory, setInventoryCategory] = useState('all')
  const [ownershipFilter, setOwnershipFilter] = useState('all') // 'all' | 'mine'
  const fileInputRef = useRef(null)

  const currentAdminId = adminProfile?.id || ''

  const handleAuthExpired = useCallback(() => {
    logoutAdmin()
    showToast('Admin session expired. Please sign in again.', 'info')
    navigate('/admin/login')
  }, [logoutAdmin, showToast, navigate])

  const loadDashboardData = useCallback(async () => {
    setLoadingList(true)
    setLoadingOrders(true)
    try {
      const [productList, orderList] = await Promise.all([
        fetchProducts(),
        fetchAdminOrders(adminToken),
      ])
      setProducts(productList)
      setOrders(orderList)
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        handleAuthExpired()
        return
      }
      showToast(err.message || 'Could not load dashboard data', 'error')
    } finally {
      setLoadingList(false)
      setLoadingOrders(false)
    }
  }, [adminToken, handleAuthExpired, showToast])

  useEffect(() => {
    if (!adminToken) return
    let cancelled = false

    Promise.all([fetchProducts(), fetchAdminOrders(adminToken)])
      .then(([productList, orderList]) => {
        if (cancelled) return
        setProducts(productList)
        setOrders(orderList)
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401 || err.status === 403) {
          handleAuthExpired()
        } else {
          showToast(err.message || 'Could not load dashboard data', 'error')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingList(false)
          setLoadingOrders(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [adminToken, handleAuthExpired, showToast])

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  const isProductOwner = useCallback(
    (product) => {
      if (!currentAdminId || !product?.createdBy) return false
      const ownerId =
        typeof product.createdBy === 'string' ? product.createdBy : product.createdBy?._id
      return Boolean(ownerId && String(ownerId) === String(currentAdminId))
    },
    [currentAdminId]
  )

  const handleImageSelect = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (JPG, PNG, WEBP)')
      return
    }
    setFormError('')
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(null)
    setImagePreview('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAddProduct = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!form.name.trim() || !form.desc.trim()) {
      setFormError('Product name and description are required')
      return
    }
    const numericPrice = Number(form.price)
    if (!form.price || Number.isNaN(numericPrice) || numericPrice <= 0) {
      setFormError('Please enter a valid price greater than 0')
      return
    }

    const formData = new FormData()
    formData.append('name', form.name.trim())
    formData.append('desc', form.desc.trim())
    formData.append('price', String(numericPrice))
    formData.append('category', form.category)
    formData.append('unit', form.unit)
    if (imageFile) {
      formData.append('image', imageFile)
    }

    setSubmitting(true)
    try {
      await createProduct(formData, adminToken)
      showToast(`"${form.name.trim()}" added to inventory!`, 'success')
      setForm(INITIAL_FORM)
      clearImage()
      await loadDashboardData()
    } catch (err) {
      if (err.status === 403 || err.status === 401) {
        handleAuthExpired()
        return
      }
      setFormError(err.message || 'Failed to add product')
    } finally {
      setSubmitting(false)
    }
  }

  const handleProductUpdated = (updatedProduct) => {
    setProducts((prev) =>
      prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
    )
    setEditingProduct(null)
    showToast(`"${updatedProduct.name}" updated successfully!`, 'success')
  }

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    setUpdatingOrderId(orderId)
    try {
      await updateAdminOrderStatus(orderId, nextStatus, adminToken)
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status: nextStatus } : o))
      )
      showToast(`Order status updated to "${nextStatus}"`, 'success')
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        handleAuthExpired()
        return
      }
      showToast(err.message || 'Could not update order status', 'error')
    } finally {
      setUpdatingOrderId('')
    }
  }

  const handleAdminLogout = () => {
    logoutAdmin()
    showToast('Signed out of Admin Portal', 'info')
    navigate('/admin/login')
  }

  const stats = useMemo(() => {
    const myProductsCount = products.filter(isProductOwner).length
    const myOrderRevenue = orders.reduce((sum, o) => sum + (Number(o.adminSubtotal) || 0), 0)
    return {
      total: products.length,
      myProducts: myProductsCount,
      myOrders: orders.length,
      myRevenue: myOrderRevenue,
    }
  }, [products, orders, isProductOwner])

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (ownershipFilter === 'mine' && !isProductOwner(p)) return false
      const matchesCat =
        inventoryCategory === 'all' ||
        (p.category || '').toLowerCase() === inventoryCategory.toLowerCase()
      const matchesSearch =
        !inventorySearch.trim() ||
        (p.name || '').toLowerCase().includes(inventorySearch.trim().toLowerCase()) ||
        (p.desc || '').toLowerCase().includes(inventorySearch.trim().toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [products, ownershipFilter, isProductOwner, inventoryCategory, inventorySearch])

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              Store Inventory &amp; Orders Dashboard
            </h1>
            <p className="text-xs text-stone-500">
              Signed in as{' '}
              <span className="font-semibold text-stone-800">
                {adminProfile?.name ? `${adminProfile.name} (${adminProfile.email})` : adminProfile?.email}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboardData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingList || loadingOrders ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Admin Logout
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Total Store Products</span>
            <Package className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Uploaded By You</span>
            <Sprout className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">{stats.myProducts}</p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className="rounded-2xl border border-stone-200/90 bg-white p-4 text-left shadow-xs transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Orders For Your Items</span>
            <ClipboardList className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">{stats.myOrders}</p>
        </button>
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500">Your Sales Revenue</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">
            {formatPrice(stats.myRevenue)}
          </p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="mt-7 inline-flex rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'inventory'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Inventory &amp; Products ({products.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'orders'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span>Customer Orders</span>
          {orders.length > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                activeTab === 'orders'
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {orders.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'inventory' ? (
        /* Two-Column Inventory Area */
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Add Product Form */}
          <section className="lg:col-span-5">
            <div className="sticky top-24 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5">
                <PlusCircle className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-extrabold text-stone-900">Add New Product</h2>
              </div>
              <p className="mt-1 text-xs text-stone-500">
                Publish a new grocery item directly to the storefront. Only you can edit products
                you upload.
              </p>

              <form onSubmit={handleAddProduct} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Organic Red Tomato"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700">Description</label>
                  <textarea
                    rows={3}
                    required
                    value={form.desc}
                    onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))}
                    placeholder="Describe freshness, origin, or taste..."
                    className="w-full resize-none rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-stone-700">Price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="80"
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-stone-700">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-500 focus:bg-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-stone-700">Pack Unit</label>
                    <select
                      value={form.unit}
                      onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-500 focus:bg-white"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Image Upload */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700">
                    Product Photo
                  </label>
                  {imagePreview ? (
                    <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-stone-50">
                      <img
                        src={imagePreview}
                        alt="Product preview"
                        className="h-44 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearImage}
                        className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-stone-900/75 text-white transition hover:bg-red-600"
                        aria-label="Remove selected image"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        handleImageSelect(e.dataTransfer.files?.[0])
                      }}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-200 bg-stone-50/70 px-4 py-7 text-center transition hover:border-emerald-400 hover:bg-emerald-50/40"
                    >
                      <Upload className="h-6 w-6 text-emerald-700" />
                      <span className="mt-2 text-xs font-bold text-stone-700">
                        Click to upload or drag &amp; drop
                      </span>
                      <span className="mt-0.5 text-[11px] text-stone-400">JPG, PNG, or WEBP</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageSelect(e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {formError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Uploading Product...</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="h-4 w-4" />
                      <span>Add Product to Store</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </section>

          {/* Live Inventory List */}
          <section className="lg:col-span-7">
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-stone-900">Catalog Inventory</h2>
                  <p className="text-xs text-stone-500">
                    {visibleProducts.length} of {products.length} items shown
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                    <input
                      type="search"
                      value={inventorySearch}
                      onChange={(e) => setInventorySearch(e.target.value)}
                      placeholder="Filter catalog..."
                      className="w-40 rounded-xl border border-stone-200 bg-stone-50 py-2 pr-3 pl-8 text-xs outline-none focus:border-emerald-500 focus:bg-white"
                    />
                  </div>
                  <select
                    value={ownershipFilter}
                    onChange={(e) => setOwnershipFilter(e.target.value)}
                    className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="all">All Uploads</option>
                    <option value="mine">My Uploads Only</option>
                  </select>
                  <select
                    value={inventoryCategory}
                    onChange={(e) => setInventoryCategory(e.target.value)}
                    className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="all">All Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loadingList ? (
                <div className="flex justify-center py-16 text-emerald-700">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-stone-200 py-14 text-center">
                  <Sprout className="mx-auto h-9 w-9 text-stone-300" />
                  <p className="mt-2 text-sm font-bold text-stone-700">No products in this view</p>
                  <p className="mt-1 text-xs text-stone-400">
                    Add a product on the left or clear your search filter.
                  </p>
                </div>
              ) : (
                <div className="mt-5 divide-y divide-stone-100">
                  {visibleProducts.map((product) => {
                    const imgUrl = getImageUrl(product.image)
                    const canEdit = isProductOwner(product)
                    const uploaderName =
                      typeof product.createdBy === 'object' ? product.createdBy?.name : ''

                    return (
                      <div
                        key={product._id}
                        className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={product.name}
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
                              {product.name}
                            </h3>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getCategoryStyle(
                                product.category
                              )}`}
                            >
                              {formatCategoryLabel(product.category)}
                            </span>
                            {canEdit ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                Uploaded by you
                              </span>
                            ) : uploaderName ? (
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500">
                                By {uploaderName}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-stone-500">{product.desc}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <div className="text-right">
                            <p className="text-sm font-extrabold text-stone-900">
                              {formatPrice(product.price)}
                            </p>
                            <p className="text-[11px] font-medium text-stone-400">
                              {product.unit || 'Standard'}
                            </p>
                          </div>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setEditingProduct(product)}
                              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        /* Admin Customer Orders View */
        <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                Customer Orders For Your Products
              </h2>
              <p className="text-xs text-stone-500">
                Orders containing products you uploaded appear here automatically with your items
                and revenue.
              </p>
            </div>
          </div>

          {loadingOrders ? (
            <div className="flex justify-center py-16 text-emerald-700">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-stone-200 py-16 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-stone-300" />
              <p className="mt-3 text-sm font-bold text-stone-700">
                No customer orders for your products yet
              </p>
              <p className="mt-1 text-xs text-stone-400">
                When a customer orders groceries you uploaded, their order details will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {orders.map((order) => {
                const badgeClass =
                  STATUS_BADGE[order.status] || 'border-stone-200 bg-stone-100 text-stone-700'
                const isUpdatingStatus = updatingOrderId === order._id

                return (
                  <article
                    key={order._id}
                    className="overflow-hidden rounded-2xl border border-stone-200/90 bg-stone-50/40"
                  >
                    {/* Order Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/70 bg-white px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-extrabold text-stone-900">
                          Order #{order._id.slice(-6).toUpperCase()}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatOrderDate(order.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700">
                          <User className="h-3.5 w-3.5 text-emerald-700" />
                          {order.customer?.name || 'Customer'}
                          {order.customer?.email ? ` (${order.customer.email})` : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                        >
                          {order.status}
                        </span>
                        <select
                          aria-label={`Update status for order ${order._id}`}
                          disabled={isUpdatingStatus}
                          value={order.status}
                          onChange={(e) => handleOrderStatusChange(order._id, e.target.value)}
                          className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 outline-none focus:border-emerald-500 focus:bg-white disabled:opacity-50"
                        >
                          {ORDER_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Items owned by this admin */}
                    <div className="divide-y divide-stone-100 bg-white px-5 py-1">
                      {(order.items || []).map((item, idx) => {
                        const imgUrl = getImageUrl(item.image)
                        return (
                          <div
                            key={`${order._id}-${item.product || idx}`}
                            className="flex items-center gap-3.5 py-3"
                          >
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                              {imgUrl ? (
                                <img
                                  src={imgUrl}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-emerald-50 text-emerald-700/50">
                                  <Sprout className="h-5 w-5" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-stone-900">
                                {item.name}
                              </p>
                              <p className="text-xs text-stone-500">
                                {formatPrice(item.price)} × {item.quantity}
                                {item.unit ? ` (${item.unit})` : ''}
                              </p>
                            </div>

                            <div className="text-right text-sm font-extrabold text-stone-900">
                              {formatPrice((Number(item.price) || 0) * (Number(item.quantity) || 0))}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* Order Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 px-5 py-2.5 text-xs text-stone-600">
                      <div className="flex items-center gap-1.5">
                        {order.deliveryAddress ? (
                          <>
                            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                            <span>
                              <strong>Address:</strong> {order.deliveryAddress}
                            </span>
                          </>
                        ) : (
                          <span>Standard delivery</span>
                        )}
                      </div>
                      <div>
                        Your items subtotal:{' '}
                        <strong className="text-sm text-emerald-800">
                          {formatPrice(order.adminSubtotal)}
                        </strong>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          adminToken={adminToken}
          onClose={() => setEditingProduct(null)}
          onSaved={handleProductUpdated}
          onAuthError={handleAuthExpired}
        />
      )}
    </div>
  )
}
