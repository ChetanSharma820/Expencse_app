import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.error('Supabase env variables missing! Check your .env file (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).')
}

export const supabase = createClient(url || '', key || '')
