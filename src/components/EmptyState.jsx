import { SearchIcon } from './icons.jsx'
import styles from './EmptyState.module.css'

export default function EmptyState({ onResetFilters }) {
  return (
    <div className={styles.empty} role="status">
      <span className={styles.iconWrap} aria-hidden="true">
        <SearchIcon size={28} />
      </span>
      <h2 className={styles.title}>No institutions found</h2>
      <p className={styles.text}>
        Try adjusting your search keywords or removing some filters to see more results.
      </p>
      <button type="button" className="btn btn-primary" onClick={onResetFilters}>
        Clear all filters
      </button>
    </div>
  )
}
