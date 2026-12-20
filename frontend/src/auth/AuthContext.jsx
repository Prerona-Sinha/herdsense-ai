import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase.js'

const LANG_KEY = 'herdsense_lang'
const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

function classify(error) {
  const m = (error?.message || '').toLowerCase()
  if (error?.status === 429 || m.includes('rate limit') || m.includes('too many') || m.includes('seconds')) return 'rate_limit'
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'no_account'
  if (m.includes('expired') || m.includes('invalid')) return 'otp_invalid'
  if (m.includes('sms') || m.includes('provider') || m.includes('twilio')) return 'sms_unavailable'
  return 'generic'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [profileLoading, setProfileLoading] = useState(false)
  const [lang, setLangState] = useState(() => localStorage.getItem(LANG_KEY) || 'en')

  useEffect(() => {
    if (!supabase) return undefined
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  const loadProfile = useCallback(async () => {
    if (!supabase || !userId) {
      setProfile(null)
      return
    }
    setProfileLoading(true)
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    setProfile(data || null)
    if (data?.preferred_language && !localStorage.getItem(LANG_KEY)) setLangState(data.preferred_language)
    setProfileLoading(false)
  }, [userId])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  const setLang = useCallback(
    async (code) => {
      setLangState(code)
      localStorage.setItem(LANG_KEY, code)
      if (supabase && userId) {
        await supabase.from('profiles').update({ preferred_language: code }).eq('id', userId)
      }
    },
    [userId]
  )

  const sendOtp = useCallback(async (phone, isSignup) => {
    if (!supabase) return { code: 'not_configured' }
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: Boolean(isSignup) } })
    return { code: error ? classify(error) : null }
  }, [])

  const verifyOtp = useCallback(
    async (phone, token) => {
      if (!supabase) return { code: 'not_configured' }
      const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' })
      if (error) return { code: classify(error) }
      if (data?.user) {
        await supabase.from('profiles').update({ preferred_language: lang }).eq('id', data.user.id)
      }
      return { code: null }
    },
    [lang]
  )

  // Phone number change: step 1 sends an OTP to the new number, step 2 confirms it.
  const requestPhoneChange = useCallback(async (newPhone) => {
    if (!supabase) return { code: 'not_configured' }
    const { error } = await supabase.auth.updateUser({ phone: newPhone })
    return { code: error ? classify(error) : null }
  }, [])

  const confirmPhoneChange = useCallback(async (newPhone, token) => {
    if (!supabase) return { code: 'not_configured' }
    const { error } = await supabase.auth.verifyOtp({ phone: newPhone, token, type: 'phone_change' })
    return { code: error ? classify(error) : null }
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
    setProfile(null)
  }, [])

  const value = useMemo(
    () => ({
      configured: supabaseConfigured,
      session,
      profile,
      loading,
      profileLoading,
      lang,
      setLang,
      sendOtp,
      verifyOtp,
      requestPhoneChange,
      confirmPhoneChange,
      signOut,
      refreshProfile: loadProfile,
    }),
    [session, profile, loading, profileLoading, lang, setLang, sendOtp, verifyOtp, requestPhoneChange, confirmPhoneChange, signOut, loadProfile]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
