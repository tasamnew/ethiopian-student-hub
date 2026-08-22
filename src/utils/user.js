export function getUserDisplayName(user, profile) {
  const profileName = typeof profile?.full_name === 'string' ? profile.full_name.trim() : ''
  if (profileName) return profileName
  if (!user) return ''
  const metaName = user.user_metadata?.full_name
  if (typeof metaName === 'string' && metaName.trim()) return metaName.trim()
  return user.email ? user.email.split('@')[0] : 'Student'
}

export function getInitials(name) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0].toUpperCase())
      .slice(0, 2)
      .join('') || '?'
  )
}
