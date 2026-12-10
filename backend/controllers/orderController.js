const Cart = require('../models/Cart')
const Order = require('../models/Order')
const Product = require('../models/Product')
const User = require('../models/User')

const FREE_DELIVERY_THRESHOLD = 499
const STANDARD_DELIVERY_FEE = 40
const ALLOWED_STATUSES = ['Placed', 'Packing', 'Out for Delivery', 'Delivered', 'Cancelled']

const placeOrder = async (req, res) => {
  try {
    const userId = req.userId
    const deliveryAddress =
      typeof req.body?.deliveryAddress === 'string' ? req.body.deliveryAddress.trim() : ''

    const [cart, user] = await Promise.all([
      Cart.findOne({ user: userId }).populate('items.product'),
      User.findById(userId).select('name email'),
    ])

    const validCartItems = (cart?.items || []).filter(
      (entry) => entry && entry.product && entry.quantity > 0
    )

    if (validCartItems.length === 0) {
      return res.status(400).json({ msg: 'Your basket is empty' })
    }

    const orderItems = validCartItems.map((entry) => {
      const product = entry.product
      return {
        product: product._id,
        admin: product.createdBy || null,
        name: product.name,
        price: Number(product.price) || 0,
        unit: product.unit || '',
        image: product.image || '',
        category: product.category || '',
        quantity: entry.quantity,
      }
    })

    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE
    const totalAmount = subtotal + deliveryFee

    const order = await Order.create({
      user: userId,
      customerName: user?.name || '',
      customerEmail: user?.email || req.userEmail || '',
      deliveryAddress,
      items: orderItems,
      subtotal,
      deliveryFee,
      totalAmount,
      status: 'Placed',
    })

    cart.items = []
    await cart.save()

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      order,
    })
  } catch (err) {
    console.error('placeOrder error:', err.message)
    return res.status(500).json({ msg: err.message })
  }
}

const getCustomerOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.userId }).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      orders,
    })
  } catch (err) {
    console.error('getCustomerOrders error:', err.message)
    return res.status(500).json({ msg: err.message })
  }
}

const getAdminOrders = async (req, res) => {
  try {
    const adminIdStr = req.adminId.toString()
    const adminProducts = await Product.find({ createdBy: req.adminId }).select('_id')
    const adminProductIdSet = new Set(adminProducts.map((p) => p._id.toString()))
    const adminProductIds = adminProducts.map((p) => p._id)

    const orders = await Order.find({
      $or: [
        { 'items.admin': req.adminId },
        ...(adminProductIds.length > 0 ? [{ 'items.product': { $in: adminProductIds } }] : []),
      ],
    })
      .populate('user', 'name email')
      .sort({ createdAt: -1 })

    const adminOrders = orders
      .map((order) => {
        const matchingItems = order.items.filter((item) => {
          const itemAdminId = item.admin ? item.admin.toString() : ''
          const itemProductId = item.product ? item.product.toString() : ''
          return itemAdminId === adminIdStr || adminProductIdSet.has(itemProductId)
        })

        if (matchingItems.length === 0) return null

        const adminSubtotal = matchingItems.reduce(
          (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
          0
        )

        return {
          _id: order._id,
          status: order.status,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          deliveryAddress: order.deliveryAddress,
          customer: {
            name: order.customerName || order.user?.name || 'Customer',
            email: order.customerEmail || order.user?.email || '',
          },
          items: matchingItems,
          adminSubtotal,
          orderTotal: order.totalAmount,
        }
      })
      .filter(Boolean)

    return res.status(200).json({
      success: true,
      orders: adminOrders,
    })
  } catch (err) {
    console.error('getAdminOrders error:', err.message)
    return res.status(500).json({ msg: err.message })
  }
}

const updateAdminOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params
    const { status } = req.body || {}

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ msg: 'Invalid order status' })
    }

    const order = await Order.findById(orderId)
    if (!order) {
      return res.status(404).json({ msg: 'Order not found' })
    }

    const adminIdStr = req.adminId.toString()
    const adminProducts = await Product.find({ createdBy: req.adminId }).select('_id')
    const adminProductIdSet = new Set(adminProducts.map((p) => p._id.toString()))

    const ownsAnyItem = order.items.some((item) => {
      const itemAdminId = item.admin ? item.admin.toString() : ''
      const itemProductId = item.product ? item.product.toString() : ''
      return itemAdminId === adminIdStr || adminProductIdSet.has(itemProductId)
    })

    if (!ownsAnyItem) {
      return res.status(403).json({ msg: 'You are not authorized to update this order' })
    }

    order.status = status
    await order.save()

    return res.status(200).json({
      success: true,
      message: 'Order status updated',
      status: order.status,
    })
  } catch (err) {
    console.error('updateAdminOrderStatus error:', err.message)
    return res.status(500).json({ msg: err.message })
  }
}

module.exports = {
  placeOrder,
  getCustomerOrders,
  getAdminOrders,
  updateAdminOrderStatus,
}
