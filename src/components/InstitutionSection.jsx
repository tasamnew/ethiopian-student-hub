import InstitutionCard from './InstitutionCard.jsx'
import styles from './InstitutionSection.module.css'

export default function InstitutionSection({
  id,
  title,
  tagline,
  icon: Icon,
  accent,
  institutions,
  onViewDetails,
}) {
  return (
    <section id={id} className={`${styles.section} ${accent === 'tvet' ? styles.tvet : styles.uni}`}>
      <div className={styles.head}>
        <span className={styles.headIcon} aria-hidden="true">
          <Icon size={22} />
        </span>
        <div className={styles.titleGroup}>
          <h2 className={styles.title}>{title}</h2>
          {tagline && <p className={styles.tagline}>{tagline}</p>}
        </div>
        <span className="count-pill">{institutions.length}</span>
      </div>

      <div className={styles.grid}>
        {institutions.map((institution) => (
          <InstitutionCard key={institution.id} institution={institution} onViewDetails={onViewDetails} />
        ))}
      </div>
    </section>
  )
}
