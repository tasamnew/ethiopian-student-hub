import { useRef, useState } from 'react'
import Modal from '../Modal.jsx'
import FormAlert from '../form/FormAlert.jsx'
import { CameraIcon } from '../icons.jsx'
import { getSupabase } from '../../lib/supabaseClient.js'
import fieldStyles from '../form/fields.module.css'
import styles from './admin.module.css'

const MAX_IMAGE_URL_LENGTH = 2048

export default function ContentFormModal({ config, initial, onClose, onSaved }) {
  const isEdit = Boolean(initial?.id)
  const [values, setValues] = useState(() => {
    const base = {}
    for (const field of config.fields) {
      base[field.name] = initial?.[field.name] ?? field.default ?? ''
    }
    return base
  })
  const [publishNow, setPublishNow] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  function setValue(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `admin/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error: uploadError } = await getSupabase()
        .storage.from('content-images')
        .upload(path, file)
      if (uploadError) throw uploadError
      const { data } = getSupabase().storage.from('content-images').getPublicUrl(path)
      if (!data?.publicUrl) throw new Error('Upload succeeded but no URL was returned.')
      setValue('image_url', data.publicUrl)
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload the image. You can paste an image URL instead.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    for (const field of config.fields) {
      const value = (values[field.name] ?? '').trim()
      if (field.required && !value) {
        setError(`${field.label} is required.`)
        return
      }
      if (value && field.maxLength && value.length > field.maxLength) {
        setError(`${field.label} must be at most ${field.maxLength} characters.`)
        return
      }
      if (field.type === 'image' && value) {
        if (value.length > MAX_IMAGE_URL_LENGTH || !/^https?:\/\//i.test(value)) {
          setError('Image must be a valid http(s) URL.')
          return
        }
      }
    }

    const payload = {}
    for (const field of config.fields) {
      const value = (values[field.name] ?? '').trim()
      payload[field.name] = field.type === 'image' ? value || null : value
    }

    setSaving(true)
    try {
      let result
      if (isEdit) {
        result = await getSupabase()
          .from(config.table)
          .update(payload)
          .eq('id', initial.id)
      } else {
        result = await getSupabase()
          .from(config.table)
          .insert({
            ...payload,
            author_id: initial.authorId,
            ...(publishNow ? { status: 'published', published_at: new Date().toISOString() } : {}),
          })
      }
      if (result.error) throw result.error
      onSaved()
    } catch (saveError) {
      setError(saveError.message || 'Could not save. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal onClose={saving ? () => {} : onClose} labelledById="content-form-title">
      <form className={styles.form} onSubmit={handleSubmit}>
        <h2 id="content-form-title" className={styles.formTitle}>
          {isEdit ? `Edit ${config.singular}` : `New ${config.singular}`}
        </h2>

        {config.fields.map((field) => {
          const id = `${config.table}-${field.name}`
          const value = values[field.name] ?? ''
          const invalid = field.required && !value.trim()

          if (field.type === 'textarea') {
            return (
              <div key={field.name} className={fieldStyles.field}>
                <label htmlFor={id} className={fieldStyles.label}>
                  {field.label}
                </label>
                <textarea
                  id={id}
                  rows={field.rows || 5}
                  maxLength={field.maxLength}
                  required={field.required}
                  className={`${fieldStyles.input} ${invalid ? fieldStyles.inputInvalid : ''}`}
                  style={{ minHeight: '120px', resize: 'vertical' }}
                  value={value}
                  onChange={(event) => setValue(field.name, event.target.value)}
                />
              </div>
            )
          }

          if (field.type === 'select') {
            return (
              <div key={field.name} className={fieldStyles.field}>
                <label htmlFor={id} className={fieldStyles.label}>
                  {field.label}
                </label>
                <select
                  id={id}
                  className={fieldStyles.input}
                  value={value}
                  onChange={(event) => setValue(field.name, event.target.value)}
                >
                  {(field.options || []).map((option) => (
                    <option key={option.value ?? option} value={option.value ?? option}>
                      {option.label ?? option}
                    </option>
                  ))}
                </select>
              </div>
            )
          }

          if (field.type === 'image') {
            return (
              <div key={field.name} className={fieldStyles.field}>
                <label htmlFor={id} className={fieldStyles.label}>
                  {field.label}
                </label>
                <div className={styles.imageFieldRow}>
                  <input
                    id={id}
                    type="url"
                    placeholder="https://…"
                    className={fieldStyles.input}
                    value={value}
                    onChange={(event) => setValue(field.name, event.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.uploadBtn}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                  >
                    <CameraIcon size={16} />
                    {uploading ? 'Uploading…' : 'Upload'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={handleUpload}
                  />
                </div>
                {value && (
                  <img src={value} alt="" className={styles.imagePreview} />
                )}
              </div>
            )
          }

          return (
            <div key={field.name} className={fieldStyles.field}>
              <label htmlFor={id} className={fieldStyles.label}>
                {field.label}
              </label>
              <input
                id={id}
                type={field.type || 'text'}
                maxLength={field.maxLength}
                required={field.required}
                placeholder={field.placeholder}
                className={`${fieldStyles.input} ${invalid ? fieldStyles.inputInvalid : ''}`}
                value={value}
                onChange={(event) => setValue(field.name, event.target.value)}
              />
            </div>
          )
        })}

        {!isEdit && (
          <label className={fieldStyles.checkboxRow}>
            <input
              type="checkbox"
              className={fieldStyles.checkbox}
              checked={publishNow}
              onChange={(event) => setPublishNow(event.target.checked)}
            />
            <span className={fieldStyles.checkboxLabel}>Publish immediately</span>
          </label>
        )}

        {error && <FormAlert variant="danger">{error}</FormAlert>}

        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.ghostBtn}
            onClick={onClose}
            disabled={saving || uploading}
          >
            Cancel
          </button>
          <button type="submit" className={styles.primaryBtn} disabled={saving || uploading}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
