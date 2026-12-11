import { supabase } from './supabase'

// Where the FastAPI server lives. Leave VITE_API_URL out of .env.local to use the local one.
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

const TIMEOUT_MS = 15000

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status // 0 means the server could not be reached at all
  }
}

async function request(method, path, body) {
  // getSession() renews the login token when it is about to expire
  const { data } = (await supabase?.auth.getSession()) ?? {}
  const token = data?.session?.access_token
  if (!token) throw new ApiError(401, 'Please log in again.')

  // A server that accepts the connection but never answers would leave the app waiting forever
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      signal: controller.signal,
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, controller.signal.aborted ? 'The server took too long to answer.' : 'Cannot reach the server.')
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    let detail = ''
    try {
      detail = (await response.json()).detail
    } catch { /* not JSON */ }
    throw new ApiError(response.status, typeof detail === 'string' && detail ? detail : `The server returned an error (${response.status}).`)
  }
  return response.status === 204 ? null : response.json()
}

export const api = {
  loadAll: () => request('GET', '/data'),
  importAll: (payload) => request('POST', '/import', payload),

  // `isNew` is only a guess at what the server has; if it's wrong, the other call is tried, so a save never fails for that reason
  async save(list, item, isNew) {
    const create = () => request('POST', `/${list}`, item)
    const update = () => request('PUT', `/${list}/${item.id}`, item)
    try {
      return await (isNew ? create() : update())
    } catch (error) {
      if (isNew && error.status === 409) {
        try {
          return await update()
        } catch (second) {
          if (second.status !== 404) throw second
          throw error // it was not "already exists" after all (for example, the tracker is missing)
        }
      }
      if (!isNew && error.status === 404) return create()
      throw error
    }
  },

  async remove(list, id) {
    try {
      await request('DELETE', `/${list}/${id}`)
    } catch (error) {
      if (error.status !== 404) throw error
    }
  },
}
