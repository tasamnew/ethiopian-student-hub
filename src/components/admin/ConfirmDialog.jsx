import { useState } from 'react'
import { AlertCircleIcon } from '../icons.jsx'
import Modal from '../Modal.jsx'
import FormAlert from '../form/FormAlert.jsx'
import styles from './admin.module.css'

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (confirmError) {
      setError(confirmError.message || 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <Modal onClose={busy ? () => {} : onClose} labelledById="confirm-dialog-title">
      <div className={styles.confirmBody}>
        <span className={`${styles.confirmIcon} ${styles.confirmIconDanger}`} aria-hidden="true">
          <AlertCircleIcon size={22} />
        </span>
        <h2 id="confirm-dialog-title" className={styles.confirmTitle}>
          {title}
        </h2>
        <p className={styles.confirmMessage}>{message}</p>
        {error && <FormAlert variant="danger">{error}</FormAlert>}
        <div className={styles.confirmActions}>
          <button type="button" className={styles.ghostBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.dangerBtn}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
