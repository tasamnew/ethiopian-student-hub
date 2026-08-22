import { TypeBadge } from './Badge.jsx'
import {
  CalendarIcon,
  CheckIcon,
  ExternalLinkIcon,
  GradCapIcon,
  GlobeIcon,
  MailIcon,
  PhoneIcon,
  PinIcon,
  ToolsIcon,
  UsersIcon,
} from './icons.jsx'
import styles from './InstitutionDetails.module.css'

function ContactItem({ icon, label, children }) {
  return (
    <div className={styles.contactItem}>
      {icon}
      <div>
        <span className={styles.contactLabel}>{label}</span>
        <span className={styles.contactValue}>{children}</span>
      </div>
    </div>
  )
}

export default function InstitutionDetails({ institution }) {
  const { name, type, city, region, established, students, description, programs, admissionRequirements, duration, contact, website } = institution
  const isUniversity = type !== 'tvet'

  return (
    <article>
      <header className={styles.header}>
        <span className={`${styles.tile} ${isUniversity ? styles.uniTile : styles.tvetTile}`} aria-hidden="true">
          {isUniversity ? <GradCapIcon size={26} /> : <ToolsIcon size={26} />}
        </span>
        <div>
          <h2 id="institution-modal-title" className={styles.name}>
            {name}
          </h2>
          <div className={styles.badges}>
            <TypeBadge type={type} />
            <span className={styles.metaChip}>
              <PinIcon size={13} />
              {city}, {region}
            </span>
            <span className={styles.metaChip}>Est. {established}</span>
            <span className={styles.metaChip}>
              <UsersIcon size={13} />
              {students} students
            </span>
          </div>
        </div>
      </header>

      <div className={styles.body}>
        <section aria-label={`About ${name}`}>
          <h3 className={styles.blockTitle}>About {name}</h3>
          <p className={styles.text}>{description}</p>
        </section>

        <section aria-label={`Programs and departments at ${name}`}>
          <h3 className={styles.blockTitle}>Programs &amp; Departments</h3>
          <ul className={styles.programList}>
            {programs.map((program) => (
              <li key={program} className={styles.listItem}>
                <CheckIcon size={15} className={styles.checkIcon} />
                {program}
              </li>
            ))}
          </ul>
          <p className={styles.duration}>
            <CalendarIcon size={17} />
            <span>
              <strong>Duration:</strong> {duration}
            </span>
          </p>
        </section>

        <section aria-label={`Admission requirements for ${name}`}>
          <h3 className={styles.blockTitle}>Admission Requirements</h3>
          <ul className={styles.reqList}>
            {admissionRequirements.map((requirement) => (
              <li key={requirement} className={styles.reqItem}>
                <CheckIcon size={15} className={styles.checkIcon} />
                {requirement}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label={`Contact information for ${name}`}>
          <h3 className={styles.blockTitle}>Contact Information</h3>
          <div className={styles.contactGrid}>
            <ContactItem icon={<PhoneIcon size={16} />} label="Phone">
              <a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>
            </ContactItem>
            <ContactItem icon={<MailIcon size={16} />} label="Email">
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </ContactItem>
            <ContactItem icon={<PinIcon size={16} />} label="Address">
              {contact.address}
            </ContactItem>
            <ContactItem icon={<GlobeIcon size={16} />} label="Website">
              <a href={website} target="_blank" rel="noopener noreferrer">
                {website.replace(/^https?:\/\//, '')}
              </a>
            </ContactItem>
          </div>
        </section>
      </div>

      <div className={styles.actions}>
        <a className="btn btn-primary" href={website} target="_blank" rel="noopener noreferrer">
          Visit Official Website
          <ExternalLinkIcon size={16} />
        </a>
        <a className="btn btn-outline" href={`mailto:${contact.email}`}>
          Contact Admissions
        </a>
      </div>
    </article>
  )
}
