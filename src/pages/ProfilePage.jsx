import { useRef, useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import ProfileCompletion from '../components/ProfileCompletion.jsx'
import { CameraIcon, UserIcon } from '../components/icons.jsx'
import { getInitials, getUserDisplayName } from '../utils/user.js'
import {
  formatList,
  getProfileCompletion,
  normalizeNullableText,
  parseListInput,
  validateAvatarFile,
  validateBio,
  validatePhone,
} from '../utils/profile.js'
import { validateFullName } from '../utils/validation.js'
import { useAuth } from '../hooks/useAuth.js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabaseClient.js'
import styles from './ProfilePage.module.css'

const STUDY_LEVELS = [
  'High school',
  'TVET Level I',
  'TVET Level II',
  'TVET Level III',
  'TVET Level IV',
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  '6th Year',
  "Master's",
  'PhD',
  'Other',
]

const AVATAR_EXT_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

function avatarStoragePath(avatarUrl) {
  if (typeof avatarUrl !== 'string') return null
  const marker = '/storage/v1/object/public/avatars/'
  const index = avatarUrl.indexOf(marker)
  if (index === -1) return null
  return decodeURIComponent(avatarUrl.slice(index + marker.length))
}

function createInitialForm(profile) {
  return {
    fullName: profile.full_name ?? '',
    institution: profile.institution ?? '',
    department: profile.department ?? '',
    studyLevel: profile.study_level ?? '',
    city: profile.city ?? '',
    phone: profile.phone ?? '',
    bio: profile.bio ?? '',
    skillsText: formatList(profile.skills),
    interestsText: formatList(profile.interests),
    avatarUrl: profile.avatar_url ?? null,
    pendingFile: null,
  }
}

export default function ProfilePage({ onNavigate }) {
  const { user, profile, updateProfile } = useAuth()

  if (!user || !profile) {
    return (
      <AuthLayout wide title="My Profile" onGoHome={() => onNavigate('home')}>
        <p className={styles.note} role="status">
          Loading your profile…
        </p>
      </AuthLayout>
    )
  }

  return (
    <ProfileEditor key={profile.id} user={user} profile={profile} updateProfile={updateProfile} onNavigate={onNavigate} />
  )
}

function ProfileEditor({ user, profile, updateProfile, onNavigate }) {
  const [form, setForm] = useState(() => createInitialForm(profile))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef(null)

  function set(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => (current[field] ? { ...current, [field]: '' } : current))
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    const fileError = validateAvatarFile(file)
    if (fileError) {
      setErrors((current) => ({ ...current, avatarUrl: fileError }))
      return
    }
    setErrors((current) => ({ ...current, avatarUrl: '' }))
    setNotice('')
    setForm((current) => ({
      ...current,
      pendingFile: file,
      avatarUrl: file ? URL.createObjectURL(file) : current.avatarUrl,
    }))
  }

  async function uploadAvatar(file) {
    const supabase = getSupabase()
    const extension = AVATAR_EXT_BY_TYPE[file.type] ?? 'jpg'
    const path = `${user.id}/avatar-${Date.now()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { contentType: file.type, upsert: false })
    if (uploadError) throw uploadError

    // Best-effort cleanup of the previous picture; ignore failures.
    const previousPath = avatarStoragePath(profile?.avatar_url)
    if (previousPath && previousPath.startsWith(`${user.id}/`)) {
      await supabase.storage.from('avatars').remove([previousPath]).catch(() => undefined)
    }

    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return data?.publicUrl ?? null
  }

  async function handleSave(event) {
    event.preventDefault()
    setNotice('')

    const nextErrors = {
      fullName: validateFullName(form.fullName),
      bio: validateBio(form.bio),
      phone: validatePhone(form.phone),
    }
    if (nextErrors.fullName || nextErrors.bio || nextErrors.phone) {
      setErrors(nextErrors)
      return
    }

    setSaving(true)
    setFormError('')
    try {
      let avatarUrl = form.pendingFile ? await uploadAvatar(form.pendingFile) : form.avatarUrl

      await updateProfile({
        full_name: normalizeNullableText(form.fullName, 60),
        institution: normalizeNullableText(form.institution, 120),
        department: normalizeNullableText(form.department, 120),
        study_level: normalizeNullableText(form.studyLevel, 40),
        city: normalizeNullableText(form.city, 80),
        bio: normalizeNullableText(form.bio, 1000),
        skills: parseListInput(form.skillsText),
        interests: parseListInput(form.interestsText),
        phone: normalizeNullableText(form.phone, 20),
        avatar_url: avatarUrl,
      })
      setNotice('Profile saved successfully.')
    } catch (saveError) {
      let message = saveError.message || 'Could not save your profile. Please try again.'
      if (/bucket/i.test(message)) {
        message =
          'Could not reach the "avatars" storage bucket. Run supabase/profile-setup.sql in the Supabase SQL Editor first.'
      }
      setFormError(message)
    } finally {
      setSaving(false)
    }
  }

  const completion = getProfileCompletion(profile)
  const displayName = getUserDisplayName(user, form.fullName ? { full_name: form.fullName } : profile)

  return (
    <AuthLayout
      wide
      title={
        <span className={styles.titleRow}>
          <UserIcon size={24} />
          My Profile
        </span>
      }
      subtitle="Keep your student profile up to date."
      onGoHome={() => onNavigate('home')}
      footer={
        <button type="button" className="auth-switch" onClick={() => onNavigate('dashboard')}>
          Back to my dashboard
        </button>
      }
    >
      {!isSupabaseConfigured && (
        <FormAlert variant="info">Supabase is not configured - changes cannot be saved.</FormAlert>
      )}
      {formError && <FormAlert variant="danger">{formError}</FormAlert>}
      {notice && <FormAlert variant="success">{notice}</FormAlert>}

      <ProfileCompletion profile={profile} />

      <form onSubmit={handleSave} noValidate className={styles.form}>
        <section aria-label="Profile picture and name" className={styles.identityRow}>
          <div className={styles.avatarBlock}>
            <span className={styles.avatarFrame}>
              {form.avatarUrl ? (
                <img src={form.avatarUrl} alt={`${displayName}'s profile`} className={styles.avatarImg} />
              ) : (
                <span className={styles.avatarInitials} aria-hidden="true">
                  {getInitials(displayName)}
                </span>
              )}
              <button
                type="button"
                className={styles.cameraBtn}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change profile picture"
                title="Change profile picture"
              >
                <CameraIcon size={15} />
              </button>
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              hidden
            />
            <span className={styles.avatarActions}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInputRef.current?.click()}>
                Change photo
              </button>
              {form.avatarUrl && (
                <button
                  type="button"
                  className={styles.removePhotoBtn}
                  onClick={() =>
                    setForm((current) => ({ ...current, avatarUrl: null, pendingFile: null }))
                  }
                >
                  Remove
                </button>
              )}
            </span>
            {errors.avatarUrl && (
              <p className={styles.fieldError} role="alert">
                {errors.avatarUrl}
              </p>
            )}
          </div>

          <div className={styles.nameFields}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="profile-full-name">
                Full name *
              </label>
              <input
                id="profile-full-name"
                className={`${styles.input} ${errors.fullName ? styles.inputInvalid : ''}`}
                value={form.fullName}
                onChange={(event) => set('fullName', event.target.value)}
                placeholder="e.g. Abebe Kebede"
                maxLength={60}
              />
              {errors.fullName && (
                <p className={styles.fieldError} role="alert">
                  {errors.fullName}
                </p>
              )}
            </div>
            <p className={styles.emailNote}>
              Email: <strong>{profile.email || user.email}</strong> (managed by Supabase Auth)
            </p>
          </div>
        </section>

        <section aria-label="Study details" className={styles.grid}>
          <Field
            id="profile-institution"
            label="Institution"
            placeholder="e.g. Addis Ababa University"
            value={form.institution}
            onChange={(value) => set('institution', value)}
          />
          <Field
            id="profile-department"
            label="Department / Field of study"
            placeholder="e.g. Computer Science"
            value={form.department}
            onChange={(value) => set('department', value)}
          />
          <div className={styles.field}>
            <label className={styles.label} htmlFor="profile-study-level">
              Study level / year
            </label>
            <select
              id="profile-study-level"
              className={styles.input}
              value={form.studyLevel}
              onChange={(event) => set('studyLevel', event.target.value)}
            >
              <option value="">Not specified</option>
              {STUDY_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>
          <Field
            id="profile-city"
            label="City"
            placeholder="e.g. Addis Ababa"
            value={form.city}
            onChange={(value) => set('city', value)}
          />
          <Field
            id="profile-phone"
            label="Phone (optional)"
            type="tel"
            placeholder="e.g. +251 91 234 5678"
            value={form.phone}
            onChange={(value) => set('phone', value)}
            error={errors.phone}
          />
        </section>

        <section aria-label="About you">
          <div className={styles.field}>
            <label className={styles.label} htmlFor="profile-bio">
              Short bio
            </label>
            <textarea
              id="profile-bio"
              className={styles.textarea}
              rows={4}
              maxLength={1000}
              value={form.bio}
              onChange={(event) => set('bio', event.target.value)}
              placeholder="Tell other students a bit about yourself…"
            />
            {errors.bio ? (
              <p className={styles.fieldError} role="alert">
                {errors.bio}
              </p>
            ) : (
              <p className={styles.hint}>{form.bio.length}/1000 characters</p>
            )}
          </div>
        </section>

        <section aria-label="Skills and interests" className={styles.grid}>
          <Field
            id="profile-skills"
            label="Skills (comma separated)"
            placeholder="e.g. JavaScript, Public speaking, Amharic tutoring"
            value={form.skillsText}
            onChange={(value) => set('skillsText', value)}
          />
          <Field
            id="profile-interests"
            label="Interests (comma separated)"
            placeholder="e.g. Scholarships, Robotics, Football"
            value={form.interestsText}
            onChange={(value) => set('interestsText', value)}
          />
        </section>

        <div className={styles.actionsRow}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={saving}
            onClick={() => {
              setForm(createInitialForm(profile))
              setErrors({})
              setNotice('')
              setFormError('')
            }}
          >
            Discard changes
          </button>
        </div>

        <p className={styles.hint}>
          Completed {completion.filled} of {completion.total} optional fields.
        </p>
      </form>
    </AuthLayout>
  )
}

function Field({ id, label, value, onChange, placeholder, type = 'text', error }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className={`${styles.input} ${error ? styles.inputInvalid : ''}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
