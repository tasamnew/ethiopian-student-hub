import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { FileTextIcon } from '../icons.jsx'
import { formatDate } from '../../utils/format.js'
import { getSupabase } from '../../lib/supabaseClient.js'
import styles from './PublicPostsSection.module.css'

export default function PublicPostsSection() {
  const [posts, setPosts] = useState(null)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let active = true
    getSupabase()
      .from('posts')
      .select('id, title, excerpt, content, category, image_url, published_at')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (active) setPosts(data ?? [])
      })
    return () => {
      active = false
    }
  }, [])

  if (posts !== null && posts.length === 0) return null

  return (
    <section id="posts" className={styles.section} aria-label="Latest posts">
      <div className={styles.sectionHead}>
        <span className={styles.sectionIcon} aria-hidden="true">
          <FileTextIcon size={20} />
        </span>
        <div>
          <h2 className={styles.sectionTitle}>News &amp; Updates</h2>
          <p className={styles.sectionTagline}>
            Scholarships, exam news, and stories for Ethiopian students
          </p>
        </div>
      </div>

      {posts === null ? (
        <p className={styles.loading} role="status">
          Loading posts…
        </p>
      ) : (
        <div className={styles.grid}>
          {posts.map((post) => (
            <article key={post.id} className={styles.card}>
              {post.image_url && (
                <img src={post.image_url} alt="" className={styles.cardImage} />
              )}
              <div className={styles.cardBody}>
                <div className={styles.cardMeta}>
                  <span className={styles.categoryChip}>{post.category}</span>
                  <span className={styles.cardDate}>{formatDate(post.published_at)}</span>
                </div>
                <h3 className={styles.cardTitle}>{post.title}</h3>
                <p className={styles.cardExcerpt}>
                  {post.excerpt || `${post.content.slice(0, 140).trimEnd()}…`}
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setSelected(post)}
                >
                  Read more
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <Modal labelledById="post-modal-title" onClose={() => setSelected(null)}>
          <div className={styles.article}>
            {selected.image_url && (
              <img src={selected.image_url} alt="" className={styles.articleImage} />
            )}
            <div className={styles.cardMeta}>
              <span className={styles.categoryChip}>{selected.category}</span>
              <span className={styles.cardDate}>{formatDate(selected.published_at)}</span>
            </div>
            <h2 id="post-modal-title" className={styles.articleTitle}>
              {selected.title}
            </h2>
            <p className={styles.articleContent}>{selected.content}</p>
          </div>
        </Modal>
      )}
    </section>
  )
}
