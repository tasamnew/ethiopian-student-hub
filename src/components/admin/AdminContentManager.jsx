import { useCallback, useEffect, useRef, useState } from 'react'
import ConfirmDialog from './ConfirmDialog.jsx'
import ContentFormModal from './ContentFormModal.jsx'
import FormAlert from '../form/FormAlert.jsx'
import {
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '../icons.jsx'
import { formatDate } from '../../utils/format.js'
import { useAuth } from '../../hooks/useAuth.js'
import { getSupabase } from '../../lib/supabaseClient.js'
import styles from './admin.module.css'

const PAGE_SIZE = 200
const SEARCH_DELAY_MS = 350

function sanitizeSearchTerm(term) {
  return term.trim().replace(/[%_(),\\]/g, '')
}

export default function AdminContentManager({ config }) {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [editorState, setEditorState] = useState(null) // null | {} | { row }
  const [deleteTarget, setDeleteTarget] = useState(null)
  const searchTimerRef = useRef(null)

  useEffect(() => {
    searchTimerRef.current = setTimeout(() => {
      setSearch(sanitizeSearchTerm(searchInput))
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(searchTimerRef.current)
  }, [searchInput])

  const load = useCallback(() => {
    let active = true

    let query = getSupabase()
      .from(config.table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE)

    if (search) query = query.ilike('title', `%${search}%`)

    query.then(({ data, error: fetchError }) => {
      if (!active) return
      if (fetchError) setError(fetchError.message || `Could not load ${config.plural}.`)
      else {
        setError('')
        setRows(data ?? [])
      }
    })

    return () => {
      active = false
    }
  }, [config.table, config.plural, search])

  useEffect(() => {
    const cleanup = load()
    return cleanup
  }, [load])

  async function togglePublished(row) {
    const nextStatus = row.status === 'published' ? 'draft' : 'published'
    const patch = { status: nextStatus }
    if (nextStatus === 'published') patch.published_at = new Date().toISOString()

    setSavingId(row.id)
    setError('')
    // Optimistic update; rolled back if RLS rejects the write.
    setRows((current) =>
      current.map((item) =>
        item.id === row.id ? { ...item, status: nextStatus } : item,
      ),
    )

    try {
      const { error: updateError } = await getSupabase()
        .from(config.table)
        .update(patch)
        .eq('id', row.id)
      if (updateError) throw updateError
    } catch (toggleError) {
      setRows((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, status: row.status } : item,
        ),
      )
      setError(toggleError.message || 'Could not update the status. Please try again.')
    } finally {
      setSavingId(null)
    }
  }

  function badgeFor(row) {
    if (!config.badgeField) return null
    const value = row[config.badgeField]
    const option = (config.badgeOptions || []).find((item) =>
      typeof item === 'string' ? item === value : item.value === value,
    )
    const label = typeof option === 'string' ? option : option?.label ?? value
    return (
      <span className={`${styles.chip} ${styles.chipNeutral}`}>{label}</span>
    )
  }

  const publishedCount = rows?.filter((row) => row.status === 'published').length ?? null

  return (
    <section aria-label={config.title} className={styles.contentSection}>
      <div className={styles.toolbar}>
        <div>
          <h2 className={styles.sectionTitle}>{config.title}</h2>
          <p className={styles.sectionHint}>
            {rows === null
              ? 'Loading…'
              : `${rows.length} total · ${publishedCount} published`}
          </p>
        </div>
        <div className={styles.toolbarActions}>
          <label className={styles.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={config.searchPlaceholder}
              aria-label={config.searchPlaceholder}
            />
          </label>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => setEditorState({})}
          >
            <PlusIcon size={16} />
            New {config.singular}
          </button>
        </div>
      </div>

      {error && <FormAlert variant="danger">{error}</FormAlert>}

      {rows === null ? (
        <p className={styles.note} role="status">
          Loading {config.plural}…
        </p>
      ) : rows.length === 0 ? (
        <p className={styles.note}>
          {search ? <>No {config.plural} match “{search}”.</> : `No ${config.plural} yet.`}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{config.singular === 'post' ? 'Post' : 'Announcement'}</th>
                <th scope="col">{config.badgeLabel || ''}</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td data-label="Title">
                    <span className={styles.titleCell}>
                      {row.image_url && (
                        <img src={row.image_url} alt="" className={styles.thumb} />
                      )}
                      <span className={styles.rowTitle}>{row.title}</span>
                    </span>
                  </td>
                  <td data-label={config.badgeLabel || ''}>{badgeFor(row)}</td>
                  <td data-label="Status">
                    <span
                      className={`${styles.statusBadge} ${
                        row.status === 'published' ? styles.statusPublished : styles.statusDraft
                      }`}
                    >
                      {row.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td data-label="Updated">{formatDate(row.updated_at)}</td>
                  <td data-label="Actions">
                    <span className={styles.actionsCell}>
                      <button
                        type="button"
                        className={`${styles.iconActionBtn} ${
                          row.status === 'published' ? styles.unpublishBtn : styles.publishBtn
                        }`}
                        onClick={() => togglePublished(row)}
                        disabled={savingId !== null}
                        title={row.status === 'published' ? 'Unpublish' : 'Publish'}
                        aria-label={
                          row.status === 'published'
                            ? `Unpublish ${row.title}`
                            : `Publish ${row.title}`
                        }
                      >
                        {row.status === 'published' ? (
                          <EyeOffIcon size={15} />
                        ) : (
                          <EyeIcon size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => setEditorState({ row })}
                        disabled={savingId !== null}
                        title="Edit"
                        aria-label={`Edit ${row.title}`}
                      >
                        <EditIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconActionBtn} ${styles.deleteBtn}`}
                        onClick={() => setDeleteTarget(row)}
                        disabled={savingId !== null}
                        title="Delete"
                        aria-label={`Delete ${row.title}`}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editorState !== null && (
        <ContentFormModal
          config={config}
          initial={editorState.row ?? { authorId: user?.id }}
          onClose={() => setEditorState(null)}
          onSaved={() => {
            setEditorState(null)
            load()
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete this ${config.singular}?`}
          message={`“${deleteTarget.title}” will be permanently removed. This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={async () => {
            const { error: deleteError } = await getSupabase()
              .from(config.table)
              .delete()
              .eq('id', deleteTarget.id)
            if (deleteError) throw new Error(deleteError.message)
            setDeleteTarget(null)
            load()
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </section>
  )
}


