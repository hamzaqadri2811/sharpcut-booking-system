const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5134').replace(/\/+$/, '')
const REQUEST_TIMEOUT_MS = 15_000

async function request(path, options) {
  if (!apiBaseUrl) {
    throw new Error('VITE_API_URL is not configured.')
  }

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
    })
    const responseText = await response.text()
    let responseBody = responseText

    if (responseText) {
      try {
        responseBody = JSON.parse(responseText)
      } catch {
        responseBody = responseText
      }
    }

    if (!response.ok) {
      const message =
        typeof responseBody === 'object' && responseBody !== null
          ? responseBody.message || responseBody.detail || responseBody.title
          : responseBody
      const error = new Error(message || `Request failed with status ${response.status}.`)
      error.status = response.status
      throw error
    }

    return responseBody
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The request timed out. Please check the server and try again.')
    }
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the booking server. Please try again shortly.')
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export function getServices() {
  return request('/api/services')
}

export function getBarbers() {
  return request('/api/barbers')
}

export function getAvailability(date) {
  return request(`/api/availability?date=${encodeURIComponent(date)}`)
}

export function createBooking(payload) {
  return request('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function lookupBooking(referenceCode, phone) {
  return request('/api/bookings/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceCode, phone }),
  })
}

export function cancelMyBooking(referenceCode, phone) {
  return request('/api/bookings/lookup/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceCode, phone }),
  })
}

export function login(username, password) {
  return request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

export function getAdminBookings(date, token) {
  return request(`/api/bookings?date=${encodeURIComponent(date)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function cancelBooking(id, token) {
  return request(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  })
}
