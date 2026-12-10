const express = require('express')
const orderController = require('../controllers/orderController')
const { emailMiddleware } = require('../middleware/emailMiddleware')
const { adminMiddleware } = require('../middleware/adminMiddleware')

const router = express.Router()

router.post('/place', emailMiddleware, orderController.placeOrder)
router.get('/my-orders', emailMiddleware, orderController.getCustomerOrders)
router.get('/admin-orders', adminMiddleware, orderController.getAdminOrders)
router.patch('/admin-orders/:orderId/status', adminMiddleware, orderController.updateAdminOrderStatus)

module.exports = router
