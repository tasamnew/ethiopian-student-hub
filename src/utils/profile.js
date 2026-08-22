export const MAX_LIST_ITEMS = 30
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

const COMPLETION_FIELDS = [
  (p) => Boolean(p?.full_name?.trim()),
  (p) => Boolean(p?.institution?.trim()),
  (p) => Boolean(p?.department?.trim()),
  (p) => Boolean(p?.study_level),
  (p) => Boolean(p?.city?.trim()),
  (p) => Boolean(p?.bio?.trim()),
  (p) => Array.isArray(p?.skills) && p.skills.length > 0,
  (p) => Array.isArray(p?.interests) && p.interests.length > 0,
]

export function getProfileCompletion(profile) {
  const filled = COMPLETION_FIELDS.filter((check) => check(profile)).length
  return {
    percent: Math.round((filled / COMPLETION_FIELDS.length) * 100),
    filled,
    total: COMPLETION_FIELDS.length,
  }
}

export function parseListInput(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .slice(0, MAX_LIST_ITEMS)
}

export function formatList(list) {
  return Array.isArray(list) ? list.join(', ') : ''
}

export function normalizeNullableText(value, maxLength) {
  const text = String(value ?? '').trim()
  if (!text) return null
  return maxLength ? text.slice(0, maxLength) : text
}

export function validatePhone(value) {
  const phone = String(value ?? '').trim()
  if (!phone) return ''
  if (!/^\+?[0-9\s\-()]{7,20}$/.test(phone)) {
    return 'Enter a valid phone number (digits with optional +, spaces, dashes).'
  }
  return ''
}

export function validateBio(value) {
  if (String(value ?? '').length > 1000) return 'Bio must be 1000 characters or fewer.'
  return ''
}

export function validateAvatarFile(file) {
  if (!file) return ''
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Choose a JPG, PNG, WebP or GIF image.'
  if (file.size > MAX_AVATAR_BYTES) return 'Image must be smaller than 2 MB.'
  return ''
}
