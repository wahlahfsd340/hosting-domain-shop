/**
 * Single HTTP client for the Next Innovations backend.
 * All business data (accounts, orders, payments, services) lives on the server.
 * LocalStorage is only used by the cart/UI preferences in StoreContext.
 */

export const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  'http://localhost:4000/api'

export class ApiError extends Error {
  constructor(message, status, payload = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = payload.code
    this.fields = payload.fields || null
  }
}

function buildUrl(path) {
  if (/^https?:\/\//i.test(path)) return path
  return `${API_BASE.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`
}

async function request(method, path, body, options = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: { Accept: 'application/json' },
    ...options,
  }

  if (body !== undefined && body !== null) {
    if (body instanceof FormData || body instanceof Blob) {
      init.body = body
    } else {
      init.headers = { ...init.headers, 'Content-Type': 'application/json' }
      init.body = JSON.stringify(body)
    }
  }

  let response
  try {
    response = await fetch(buildUrl(path), init)
  } catch (err) {
    throw new ApiError(
      'Cannot reach the server. Start the backend with `npm run dev:server` (see README).',
      0,
      { code: 'NETWORK_ERROR' },
    )
  }

  const contentType = response.headers.get('content-type') || ''
  let payload = null
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null)
  } else if (contentType.includes('text/')) {
    payload = { text: await response.text() }
  }

  if (!response.ok) {
    throw new ApiError(
      (payload && (payload.error || payload.message)) || `Request failed (${response.status})`,
      response.status,
      payload || {},
    )
  }

  return payload
}

export const api = {
  get: (path, options) => request('GET', path, undefined, options),
  post: (path, body, options) => request('POST', path, body, options),
  patch: (path, body, options) => request('PATCH', path, body, options),
  put: (path, body, options) => request('PUT', path, body, options),
  del: (path, options) => request('DELETE', path, undefined, options),
}

export default api
