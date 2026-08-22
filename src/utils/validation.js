const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateFullName(value) {
  const name = value.trim()
  if (!name) return 'Full name is required.'
  if (name.length < 2) return 'Name must be at least 2 characters.'
  if (name.length > 60) return 'Name must be 60 characters or fewer.'
  return ''
}

export function validateEmail(value) {
  const email = value.trim()
  if (!email) return 'Email is required.'
  if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address (e.g. name@example.com).'
  return ''
}

export function validatePassword(value) {
  if (!value) return 'Password is required.'
  if (value.length < 8) return 'Password must be at least 8 characters long.'
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Password must contain at least one letter and one number.'
  }
  return ''
}

export function validateConfirmPassword(password, confirm) {
  if (!confirm) return 'Please confirm your password.'
  if (password !== confirm) return 'Passwords do not match.'
  return ''
}

export const PASSWORD_HINT = 'At least 8 characters with at least one letter and one number.'
