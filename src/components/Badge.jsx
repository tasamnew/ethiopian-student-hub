import { TYPE_LABELS } from '../data/institutions.js'
import styles from './Badge.module.css'

export default function Badge({ variant = 'neutral', children }) {
  const variantClass = styles[variant] || styles.neutral
  return <span className={`${styles.badge} ${variantClass}`}>{children}</span>
}

export function TypeBadge({ type }) {
  return <Badge variant={type === 'tvet' ? 'tvet' : 'university'}>{TYPE_LABELS[type]}</Badge>
}
