import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext.js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabaseClient.js'
import { clearRememberPreference, setRememberPreference } from '../lib/authStorage.js'

function normalizeAuthError(error) {
  const raw = error?.message ?? ''
  const message = raw.toLowerCase()
  if (message.includes('invalid login credentials')) {
    return new Error('Incorrect email or password. Please try again.')
  }
  if (message.includes('email not confirmed')) {
    return new Error('Please confirm your email address first. Check your inbox for the confirmation link.')
  }
  if (message.includes('already registered') || message.includes('already exists')) {
    return new Error('An account with this email already exists. Try signing in instead.')
  }
  if (message.includes('rate limit')) {
    return new Error('Too many attempts. Please wait a minute and try again.')
  }
  if (message.includes('password should be at least')) {
    return new Error(raw.replace('Password should', 'Password must').replace('characters', ' characters'))
  }
  return new Error(raw || 'Something went wrong. Please try again.')
}

const PROFILE_FIELDS =
  'id, email, full_name, role, created_at, avatar_url, institution, department, study_level, city, bio, skills, interests, phone'

// Email links must open the real site. Inside the Capacitor app the WebView
// origin is "http(s)://localhost", which Supabase does not allow as a
// redirect target - so app builds set VITE_SITE_URL to the deployed URL.
const SITE_ORIGIN = import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, '') || window.location.origin

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [initializing, setInitializing] = useState(isSupabaseConfigured)
  // undefined = not fetched yet for the current user, null = no profile row.
  const [profile, setProfile] = useState(undefined)

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined

    let active = true
    const supabase = getSupabase()

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(data.session?.user ?? null)
      setInitializing(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (!session) setProfile(null)
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return undefined

    let active = true
    getSupabase()
      .from('profiles')
      .select(PROFILE_FIELDS)
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        // A missing row (or RLS-blocked read) simply means "no special role".
        if (active) setProfile(data ?? null)
      })

    return () => {
      active = false
    }
  }, [userId])

  const refreshProfile = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) return null
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(PROFILE_FIELDS)
      .eq('id', userId)
      .single()
    if (error) return null
    setProfile(data ?? null)
    return data ?? null
  }, [userId])

  const updateProfile = useCallback(
    async (patch) => {
      if (!userId || !isSupabaseConfigured) throw new Error('You must be logged in.')
      const { error } = await getSupabase().from('profiles').update(patch).eq('id', userId)
      if (error) throw new Error(error.message)
      await refreshProfile()
    },
    [userId, refreshProfile],
  )

  const signUp = useCallback(async ({ fullName, email, password }) => {
    const supabase = getSupabase()
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${SITE_ORIGIN}/`,
      },
    })
    if (error) throw normalizeAuthError(error)
    return { needsEmailConfirmation: !data.session && Boolean(data.user) }
  }, [])

  const signIn = useCallback(async ({ email, password, remember = true }) => {
    setRememberPreference(remember !== false)
    const supabase = getSupabase()
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw normalizeAuthError(error)
  }, [])

  const signOut = useCallback(async () => {
    const supabase = getSupabase()
    const { error } = await supabase.auth.signOut()
    setProfile(null)
    clearRememberPreference()
    if (error) throw normalizeAuthError(error)
  }, [])

  const value = useMemo(() => {
    const role = profile?.role ?? 'user'
    return {
      user,
      initializing,
      isAuthenticated: Boolean(user),
      profile,
      profileLoading: Boolean(user) && profile === undefined,
      role,
      isAdmin: role === 'admin' || role === 'super_admin',
      isSuperAdmin: role === 'super_admin',
      refreshProfile,
      updateProfile,
      signUp,
      signIn,
      signOut,
    }
  }, [user, initializing, profile, refreshProfile, updateProfile, signUp, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
