import { getProfileCompletion } from '../utils/profile.js'
import styles from './ProfileCompletion.module.css'

export default function ProfileCompletion({ profile }) {
  const { percent } = getProfileCompletion(profile)

  return (
    <div
      className={styles.wrap}
      role="status"
      aria-label={`Profile ${percent}% complete`}
      title="Fill in your institution, department, study level, city, bio, skills and interests to reach 100%."
    >
      <div className={styles.header}>
        <span className={styles.label}>Profile</span>
        <span className={styles.value}>{percent}% complete</span>
      </div>
      <div
        className={styles.track}
        aria-hidden="true"
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
