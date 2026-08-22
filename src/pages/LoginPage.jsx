import { useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import TextField from '../components/form/TextField.jsx'
import PasswordField from '../components/form/PasswordField.jsx'
import CheckboxField from '../components/form/CheckboxField.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { validateEmail } from '../utils/validation.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'

const NOT_CONFIGURED_MESSAGE =
  'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

export default function LoginPage({ onNavigate }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState({ email: '', password: '' })
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)


  async function handleSubmit(event) {
    event.preventDefault()
    if (!isSupabaseConfigured) {
      setServerError(NOT_CONFIGURED_MESSAGE)
      return
    }
    const nextErrors = {
      email: validateEmail(email),
      password: password ? '' : 'Password is required.',
    }
    setErrors(nextErrors)
    if (nextErrors.email || nextErrors.password) return

    setSubmitting(true)
    setServerError('')
    try {
      await signIn({ email, password, remember })
      onNavigate('dashboard')
    } catch (error) {
      setServerError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your profile and make the most of the Ethiopian Student Hub."
      onGoHome={() => onNavigate('home')}
      footer={
        <>
          New here?{' '}
          <button type="button" className="auth-switch" onClick={() => onNavigate('register')}>
            Create an account
          </button>
        </>
      }
    >
      {!isSupabaseConfigured && <FormAlert variant="info">{NOT_CONFIGURED_MESSAGE}</FormAlert>}
      {serverError && <FormAlert variant="danger">{serverError}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="stack-form">
          <TextField
            id="login-email"
            label="Email address"
            type="email"
            value={email}
            onChange={(value) => {
              setEmail(value)
              setErrors((current) => ({ ...current, email: '' }))
            }}
            placeholder="you@example.com"
            autoComplete="email"
            error={errors.email}
          />
          <PasswordField
            id="login-password"
            label="Password"
            value={password}
            onChange={(value) => {
              setPassword(value)
              setErrors((current) => ({ ...current, password: '' }))
            }}
            placeholder="Your password"
            autoComplete="current-password"
            error={errors.password}
          />
          <CheckboxField
            id="login-remember"
            checked={remember}
            onChange={setRemember}
            label="Remember me on this device"
          />
          <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign In'}
          </button>
        </div>
      </form>
    </AuthLayout>
  )
}
