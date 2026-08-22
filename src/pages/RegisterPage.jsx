import { useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import TextField from '../components/form/TextField.jsx'
import PasswordField from '../components/form/PasswordField.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import { useAuth } from '../hooks/useAuth.js'
import {
  PASSWORD_HINT,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
} from '../utils/validation.js'
import { isSupabaseConfigured } from '../lib/supabaseClient.js'

const NOT_CONFIGURED_MESSAGE =
  'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

export default function RegisterPage({ onNavigate }) {
  const { signUp } = useAuth()
  const [values, setValues] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  function updateField(field) {
    return (value) => {
      setValues((current) => ({ ...current, [field]: value }))
      setErrors((current) => ({ ...current, [field]: '' }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isSupabaseConfigured) {
      setServerError(NOT_CONFIGURED_MESSAGE)
      return
    }
    const nextErrors = {
      fullName: validateFullName(values.fullName),
      email: validateEmail(values.email),
      password: validatePassword(values.password),
      confirm: validateConfirmPassword(values.password, values.confirm),
    }
    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) return

    setSubmitting(true)
    setServerError('')
    try {
      const result = await signUp(values)
      if (result.needsEmailConfirmation) {
        setAwaitingConfirmation(true)
      } else {
        onNavigate('dashboard')
      }
    } catch (error) {
      setServerError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (awaitingConfirmation) {
    return (
      <AuthLayout
        title="Confirm your email"
        onGoHome={() => onNavigate('home')}
        footer={
          <>
            Already confirmed?{' '}
            <button type="button" className="auth-switch" onClick={() => onNavigate('login')}>
              Sign in
            </button>
          </>
        }
      >
        <FormAlert variant="success">
          Account created for <strong>{values.email.trim()}</strong>! We sent a confirmation link to
          your inbox.
        </FormAlert>
        <p className="auth-note">
          Open the email and click the confirmation link to activate your account. Once confirmed,
          you can sign in with your email and password.
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join the Ethiopian Student Hub to explore universities and TVET colleges with a personal profile."
      onGoHome={() => onNavigate('home')}
      footer={
        <>
          Already have an account?{' '}
          <button type="button" className="auth-switch" onClick={() => onNavigate('login')}>
            Sign in
          </button>
        </>
      }
    >
      {!isSupabaseConfigured && <FormAlert variant="info">{NOT_CONFIGURED_MESSAGE}</FormAlert>}
      {serverError && <FormAlert variant="danger">{serverError}</FormAlert>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="stack-form">
          <TextField
            id="register-name"
            label="Full name"
            value={values.fullName}
            onChange={updateField('fullName')}
            placeholder="e.g. Abebe Kebede"
            autoComplete="name"
            error={errors.fullName}
          />
          <TextField
            id="register-email"
            label="Email address"
            type="email"
            value={values.email}
            onChange={updateField('email')}
            placeholder="you@example.com"
            autoComplete="email"
            error={errors.email}
          />
          <PasswordField
            id="register-password"
            label="Password"
            value={values.password}
            onChange={updateField('password')}
            placeholder="Create a strong password"
            autoComplete="new-password"
            hint={PASSWORD_HINT}
            error={errors.password}
          />
          <PasswordField
            id="register-confirm"
            label="Confirm password"
            value={values.confirm}
            onChange={updateField('confirm')}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            error={errors.confirm}
          />
          <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
        </div>
      </form>
    </AuthLayout>
  )
}
