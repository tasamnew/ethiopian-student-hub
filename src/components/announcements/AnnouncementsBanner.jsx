import { useEffect, useState } from 'react'
import FormAlert from '../form/FormAlert.jsx'
import { MegaphoneIcon } from '../icons.jsx'
import { formatDate } from '../../utils/format.js'
import { getSupabase } from '../../lib/supabaseClient.js'
import styles from './AnnouncementsBanner.module.css'

const PRIORITY_RANK = { critical: 0, important: 1, normal: 2 }

const PRIORITY_LABELS = {
  critical: 'Critical',
  important: 'Important',
  normal: 'Notice',
}

export default function AnnouncementsBanner() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    let active = true
    getSupabase()
      .from('announcements')
      .select('id, title, body, priority, image_url, published_at')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(20)
      .then(({ data, error: fetchError }) => {
        if (!active) return
        if (fetchError) {
          setError(fetchError.message)
          setItems([])
          return
        }
        const sorted = [...(data ?? [])].sort(
          (a, b) =>
            (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2) ||
            new Date(b.published_at ?? 0) - new Date(a.published_at ?? 0),
        )
        setItems(sorted.slice(0, 3))
      })
    return () => {
      active = false
    }
  }, [])

  if (items !== null && items.length === 0 && !error) return null

  return (
    <section className={styles.banner} aria-label="Announcements">
      <div className={styles.bannerHead}>
        <span className={styles.bannerIcon} aria-hidden="true">
          <MegaphoneIcon size={20} />
        </span>
        <div>
          <h2 className={styles.bannerTitle}>Announcements</h2>
          <p className={styles.bannerSub}>Official updates from the Ethiopian Student Hub team</p>
        </div>
      </div>

      {error && <FormAlert variant="info">Announcements are unavailable right now.</FormAlert>}

      {items === null ? (
        <p className={styles.loading} role="status">
          Loading announcements…
        </p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => {
            const expanded = expandedId === item.id
            return (
              <li key={item.id} className={`${styles.item} ${styles[item.priority] || ''}`}>
                <button
                  type="button"
                  className={styles.itemHead}
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                  aria-expanded={expanded}
                >
                  <span className={`${styles.priorityBadge} ${styles[item.priority] || ''}`}>
                    {PRIORITY_LABELS[item.priority] || item.priority}
                  </span>
                  <span className={styles.itemTitle}>{item.title}</span>
                  <span className={styles.itemDate}>{formatDate(item.published_at)}</span>
                </button>
                {(expanded || items.length === 1) && (
                  <div className={styles.itemBody}>
                    {item.image_url && (
                      <img src={item.image_url} alt="" className={styles.itemImage} />
                    )}
                    <p>{item.body}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
