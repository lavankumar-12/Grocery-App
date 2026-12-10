import { apiRequest } from './client'

export function placeOrder({ deliveryAddress = '' } = {}, userToken) {
  return apiRequest('/api/orders/place', {
    method: 'POST',
    body: { deliveryAddress },
    token: userToken,
  })
}

export async function fetchMyOrders(userToken) {
  const data = await apiRequest('/api/orders/my-orders', {
    method: 'GET',
    token: userToken,
  })
  return Array.isArray(data?.orders) ? data.orders : []
}

export async function fetchAdminOrders(adminToken) {
  const data = await apiRequest('/api/orders/admin-orders', {
    method: 'GET',
    token: adminToken,
  })
  return Array.isArray(data?.orders) ? data.orders : []
}

export function updateAdminOrderStatus(orderId, status, adminToken) {
  return apiRequest(`/api/orders/admin-orders/${orderId}/status`, {
    method: 'PATCH',
    body: { status },
    token: adminToken,
  })
}
