import { createClient } from '@supabase/supabase-js'

// Only VITE_ variables reach the browser, which is why this is the publishable key and never the secret one.
// Row-level security in the database is what protects the data, not the secrecy of this key.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isConfigured = Boolean(url && key)

// null when the .env.local file is missing, so the app can explain what to do instead of crashing
export const supabase = isConfigured ? createClient(url, key) : null
