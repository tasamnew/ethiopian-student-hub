import { useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import ProfileCompletion from '../components/ProfileCompletion.jsx'
import { CheckCircleIcon, LogoutIcon, MailIcon, ShieldIcon } from '../components/icons.jsx'
import { getInitials, getUserDisplayName } from '../utils/user.js'
import { useAuth } from '../hooks/useAuth.js'
import styles from './DashboardPage.module.css'

function ChipList({ label, items }) {
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <div className={styles.chipGroup}>
      <span className={styles.chipLabel}>{label}</span>
      <div className={styles.chips}>
        {items.map((item) => (
          <span key={item} className={styles.chip}>
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function DashboardPage({ onNavigate }) {
  const { user, profile, isAdmin, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  if (!user) return null

  const displayName = getUserDisplayName(user, profile)
  const email = user.email ?? 'Unknown email'
  const createdAt = user.created_at ? new Date(user.created_at) : null
  const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at)
  const avatarUrl = typeof profile?.avatar_url === 'string' ? profile.avatar_url : ''

  async function handleSignOut() {
    setSigningOut(true)
    setError('')
    try {
      await signOut()
      onNavigate('home')
    } catch (signOutError) {
      setError(signOutError.message || 'Could not log out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <AuthLayout
      wide
      title={`Hello, ${displayName}`}
      subtitle="This is your personal space on the Ethiopian Student Hub."
      onGoHome={() => onNavigate('home')}
      footer={
        <button type="button" className="auth-switch" onClick={() => onNavigate('home')}>
          Browse universities &amp; TVET colleges
        </button>
      }
    >
      {error && <FormAlert variant="danger">{error}</FormAlert>}

      <div className={styles.profileHeader}>
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className={styles.avatarImg} />
        ) : (
          <span className={styles.avatar} aria-hidden="true">
            {getInitials(displayName)}
          </span>
        )}
        <div className={styles.identity}>
          <h2 className={styles.name}>{displayName}</h2>
          <p className={styles.emailRow}>
            <MailIcon size={15} />
            {email}
            {emailVerified ? (
              <span className={`${styles.badge} ${styles.ok}`}>
                <CheckCircleIcon size={13} />
                Verified
              </span>
            ) : (
              <span className={`${styles.badge} ${styles.pending}`}>Pending verification</span>
            )}
          </p>
        </div>
        <button
          type="button"
          className={`btn btn-outline btn-sm ${styles.editBtn}`}
          onClick={() => onNavigate('profile')}
        >
          Edit my profile
        </button>
      </div>

      <ProfileCompletion profile={profile ?? null} />

      <section aria-label="Account details">
        <h3 className={styles.sectionTitle}>Account details</h3>
        <div className={styles.detailsGrid}>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Member since</span>
            <span className={styles.itemValue}>
              {createdAt
                ? createdAt.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : '—'}
            </span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Sign-in method</span>
            <span className={styles.itemValue}>Email &amp; password</span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Account status</span>
            <span className={styles.itemValue}>{emailVerified ? 'Active' : 'Awaiting confirmation'}</span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Phone</span>
            <span className={styles.itemValue}>{profile?.phone || '—'}</span>
          </div>
        </div>
      </section>

      <section aria-label="Study profile">
        <h3 className={styles.sectionTitle}>Study profile</h3>
        <div className={styles.detailsGrid}>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Institution</span>
            <span className={styles.itemValue}>{profile?.institution || '—'}</span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Department</span>
            <span className={styles.itemValue}>{profile?.department || '—'}</span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>Study level / year</span>
            <span className={styles.itemValue}>{profile?.study_level || '—'}</span>
          </div>
          <div className={styles.item}>
            <span className={styles.itemLabel}>City</span>
            <span className={styles.itemValue}>{profile?.city || '—'}</span>
          </div>
        </div>
      </section>

      {(profile?.bio || profile?.skills?.length > 0 || profile?.interests?.length > 0) && (
        <section aria-label="About" className={styles.aboutSection}>
          <h3 className={styles.sectionTitle}>About</h3>
          {profile?.bio && <p className={styles.bio}>{profile.bio}</p>}
          <ChipList label="Skills" items={profile?.skills} />
          <ChipList label="Interests" items={profile?.interests} />
        </section>
      )}

      <div className={styles.actionsRow}>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('profile')}>
          Edit My Profile
        </button>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('admin')}>
            <ShieldIcon size={16} />
            Admin Dashboard
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('home')}>
          Browse Institutions
        </button>
        <button type="button" className="btn btn-outline" onClick={handleSignOut} disabled={signingOut}>
          <LogoutIcon size={16} />
          {signingOut ? 'Logging out…' : 'Log Out'}
        </button>
      </div>
    </AuthLayout>
  )
}
