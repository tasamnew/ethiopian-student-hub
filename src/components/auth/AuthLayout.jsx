import { GradCapIcon } from '../icons.jsx'
import styles from './AuthLayout.module.css'

export default function AuthLayout({ title, subtitle, footer, onGoHome, wide = false, children }) {
  return (
    <div className={styles.wrapper}>
      <div className={`${styles.card} ${wide ? styles.wide : ''}`}>
        <button type="button" className={styles.brand} onClick={onGoHome} aria-label="Back to home">
          <span className={styles.logo}>
            <GradCapIcon size={20} />
          </span>
          <span className={styles.brandName}>
            Ethiopian Student <span>Hub</span>
          </span>
        </button>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  )
}
