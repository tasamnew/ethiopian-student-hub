import { GradCapIcon, PinIcon, ToolsIcon, ChevronDownIcon, BookOpenIcon } from './icons.jsx'
import styles from './FilterBar.module.css'

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Institutions' },
  { value: 'university', label: 'Universities' },
  { value: 'tvet', label: 'TVET Colleges' },
]

export default function FilterBar({
  type,
  onTypeChange,
  region,
  regionOptions,
  onRegionChange,
  resultCount,
  totalCount,
  hasActiveFilters,
  onResetFilters,
}) {
  return (
    <div className={styles.bar}>
      <fieldset className={styles.tabs}>
        <legend className="visually-hidden">Institution type</legend>
        {TYPE_OPTIONS.map((option) => {
          const isActive = type === option.value
          const accentClass =
            option.value === 'university'
              ? styles.tabUniActive
              : option.value === 'tvet'
                ? styles.tabTvetActive
                : styles.tabAllActive
          return (
            <label
              key={option.value}
              className={`${styles.tab} ${isActive ? `${styles.tabActive} ${accentClass}` : ''}`}
            >
              <input
                className="visually-hidden"
                type="radio"
                name="institution-type"
                value={option.value}
                checked={isActive}
                onChange={() => onTypeChange(option.value)}
              />
              {option.value === 'university' && <GradCapIcon size={16} />}
              {option.value === 'tvet' && <ToolsIcon size={16} />}
              {option.value === 'all' && <BookOpenIcon size={16} />}
              {option.label}
            </label>
          )
        })}
      </fieldset>

      <div className={styles.selectWrap}>
        <PinIcon size={16} className={styles.selectPin} />
        <label className="visually-hidden" htmlFor="region-filter">
          Filter by region or city
        </label>
        <select
          id="region-filter"
          className={styles.select}
          value={region}
          onChange={(event) => onRegionChange(event.target.value)}
        >
          <option value="all">All Regions &amp; Cities</option>
          {regionOptions.map((regionName) => (
            <option key={regionName} value={regionName}>
              {regionName}
            </option>
          ))}
        </select>
        <ChevronDownIcon size={15} className={styles.selectChevron} />
      </div>

      <p className={styles.count} role="status">
        Showing <strong>{resultCount}</strong> of {totalCount} institutions
      </p>

      {hasActiveFilters && (
        <button type="button" className={styles.resetBtn} onClick={onResetFilters}>
          Reset filters
        </button>
      )}
    </div>
  )
}
