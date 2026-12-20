const BASE_URL = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const errBody = await res.json()
      detail = errBody.detail || detail
    } catch {
      // keep default message
    }
    throw new Error(detail)
  }

  if (res.status === 204) return null
  return res.json()
}

export const api = {
  getHealth: () => request('/health'),
  getDashboardSummary: () => request('/dashboard/summary'),
  getSpeciesProfiles: () => request('/species'),

  listAnimals: (params = {}) => {
    const query = new URLSearchParams()
    if (params.species && params.species !== 'all') query.set('species', params.species)
    if (params.status && params.status !== 'all') query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    const qs = query.toString()
    return request(`/animals${qs ? `?${qs}` : ''}`)
  },
  getAnimalDetail: (id, limit = 60) => request(`/animals/${id}?limit=${limit}`),
  createAnimal: (payload) =>
    request('/animals', { method: 'POST', body: JSON.stringify(payload) }),
  updateAnimal: (id, payload) =>
    request(`/animals/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAnimal: (id) => request(`/animals/${id}`, { method: 'DELETE' }),

  listAlerts: (params = {}) => {
    const query = new URLSearchParams()
    if (params.status && params.status !== 'all') query.set('status', params.status)
    if (params.severity && params.severity !== 'all') query.set('severity', params.severity)
    if (params.species && params.species !== 'all') query.set('species', params.species)
    const qs = query.toString()
    return request(`/alerts${qs ? `?${qs}` : ''}`)
  },
  updateAlertStatus: (id, status) =>
    request(`/alerts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getModelStatus: () => request('/models/status'),
  retrainModels: () => request('/models/retrain', { method: 'POST' }),

  injectDemoScenario: (payload) =>
    request('/demo/inject', { method: 'POST', body: JSON.stringify(payload) }),
  resetDemoData: () => request('/demo/reset', { method: 'POST' }),
}
