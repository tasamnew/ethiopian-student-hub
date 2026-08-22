import { CloseIcon, SearchIcon } from './icons.jsx'
import styles from './SearchBar.module.css'

export default function SearchBar({ value, onChange, placeholder }) {
  return (
    <div className={styles.searchWrap}>
      <SearchIcon size={18} className={styles.searchIcon} />
      <label className="visually-hidden" htmlFor="institution-search">
        Search institutions
      </label>
      <input
        id="institution-search"
        type="search"
        className={styles.input}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
      {value && (
        <button
          type="button"
          className={styles.clearBtn}
          onClick={() => onChange('')}
          aria-label="Clear search"
        >
          <CloseIcon size={16} />
        </button>
      )}
    </div>
  )
}
