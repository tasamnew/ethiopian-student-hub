import { AlertCircleIcon, CheckCircleIcon, InfoIcon } from '../icons.jsx'
import styles from './FormAlert.module.css'

const ICONS = {
  danger: AlertCircleIcon,
  success: CheckCircleIcon,
  info: InfoIcon,
}

export default function FormAlert({ variant = 'info', children }) {
  const IconComponent = ICONS[variant] || InfoIcon

  return (
    <div
      className={`${styles.alert} ${styles[variant] || styles.info}`}
      role={variant === 'danger' ? 'alert' : 'status'}
    >
      <IconComponent size={18} className={styles.icon} />
      <div className={styles.content}>{children}</div>
    </div>
  )
}
