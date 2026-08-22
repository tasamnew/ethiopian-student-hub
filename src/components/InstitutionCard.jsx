import Badge, { TypeBadge } from './Badge.jsx'
import { ArrowRightIcon, GradCapIcon, PinIcon, ToolsIcon } from './icons.jsx'
import styles from './InstitutionCard.module.css'

const MAX_VISIBLE_PROGRAMS = 4

export default function InstitutionCard({ institution, onViewDetails }) {
  const { name, type, city, region, programs, description, established, students } = institution
  const visiblePrograms = programs.slice(0, MAX_VISIBLE_PROGRAMS)
  const remaining = programs.length - visiblePrograms.length

  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <span
          className={`${styles.tile} ${type === 'tvet' ? styles.tvetTile : styles.uniTile}`}
          aria-hidden="true"
        >
          {type === 'tvet' ? <ToolsIcon /> : <GradCapIcon />}
        </span>
        <TypeBadge type={type} />
      </div>

      <h3 className={styles.name}>{name}</h3>

      <p className={styles.location}>
        <PinIcon size={15} />
        {city}, {region}
      </p>

      <ul className={styles.programs} aria-label={`Available programs at ${name}`}>
        {visiblePrograms.map((program) => (
          <li key={program} className={styles.programChip}>
            {program}
          </li>
        ))}
        {remaining > 0 && <li className={`${styles.programChip} ${styles.programMore}`}>+{remaining} more</li>}
      </ul>

      <p className={styles.description}>{description}</p>

      <div className={styles.footer}>
        <Badge variant="neutral">
          Est. {established} · {students} students
        </Badge>
        <button
          type="button"
          className={`btn btn-outline btn-sm ${styles.detailsBtn}`}
          onClick={() => onViewDetails(institution)}
        >
          View Details
          <ArrowRightIcon size={16} />
        </button>
      </div>
    </article>
  )
}
