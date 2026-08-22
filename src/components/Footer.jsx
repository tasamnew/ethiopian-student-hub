import { GradCapIcon, MailIcon, PhoneIcon } from './icons.jsx'
import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div>
          <a href="#top" className={styles.brand}>
            <span className={styles.logo}>
              <GradCapIcon size={19} />
            </span>
            <span className={styles.brandName}>
              Ethiopian Student <span>Hub</span>
            </span>
          </a>
          <p className={styles.about}>
            A central place for Ethiopian students to explore higher education and technical
            training pathways, compare programs, and plan their next step with confidence.
          </p>
        </div>

        <nav aria-label="Explore">
          <h3 className={styles.colTitle}>Explore</h3>
          <ul className={styles.linkList}>
            <li>
              <a className={styles.link} href="#universities">
                Universities
              </a>
            </li>
            <li>
              <a className={styles.link} href="#tvet">
                TVET Colleges
              </a>
            </li>
            <li>
              <a className={styles.link} href="#search-controls">
                Search &amp; Filters
              </a>
            </li>
          </ul>
        </nav>

        <div>
          <h3 className={styles.colTitle}>Contact</h3>
          <ul className={styles.linkList}>
            <li>
              <a className={`${styles.link} ${styles.contactLink}`} href="mailto:hello@estudenthub.et">
                <MailIcon size={15} /> hello@estudenthub.et
              </a>
            </li>
            <li>
              <a className={`${styles.link} ${styles.contactLink}`} href="tel:+251900000000">
                <PhoneIcon size={15} /> +251 900 000 000
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className={`container ${styles.bottom}`}>
        <p>© {new Date().getFullYear()} Ethiopian Student Hub. All rights reserved.</p>
        <p>Institution data shown is for demonstration purposes.</p>
      </div>
    </footer>
  )
}
