import { useCallback, useEffect, useRef, useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import { SearchIcon, ShieldIcon, UsersIcon } from '../components/icons.jsx'
import { getInitials } from '../utils/user.js'
import { useAuth } from '../hooks/useAuth.js'
import { getSupabase } from '../lib/supabaseClient.js'
import styles from './AdminPage.module.css'

const PAGE_SIZE = 50
const SEARCH_DELAY_MS = 350

function sanitizeSearchTerm(term) {
  // PostgREST `or=` syntax treats commas/parens as separators; strip them.
  return term.trim().replace(/[%_(),\\]/g, '')
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function AdminPage({ onNavigate }) {
  const { user, isAdmin } = useAuth()
  // null rows = first load still running; afterwards previous rows stay visible.
  const [users, setUsers] = useState(null)
  const [totalUsers, setTotalUsers] = useState(0)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [savingId, setSavingId] = useState(null)
  const searchTimerRef = useRef(null)

  useEffect(() => {
    searchTimerRef.current = setTimeout(() => {
      setSearch(sanitizeSearchTerm(searchInput))
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(searchTimerRef.current)
  }, [searchInput])

  useEffect(() => {
    if (!isAdmin) return undefined

    let active = true

    let query = getSupabase()
      .from('profiles')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE)

    if (search) {
      query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`)
    }

    query.then(({ data, count, error: fetchError }) => {
      if (!active) return
      if (fetchError) {
        setError(fetchError.message || 'Could not load users.')
      } else {
        setError('')
        setUsers(data ?? [])
        setTotalUsers(count ?? data?.length ?? 0)
      }
    })

    return () => {
      active = false
    }
  }, [isAdmin, search])

  const changeRole = useCallback(async (targetUser, nextRole) => {
    const previousRole = targetUser.role
    if (previousRole === nextRole) return

    setSavingId(targetUser.id)
    setError('')
    // Optimistic update; rolled back if RLS rejects the write.
    setUsers((current) =>
      current.map((row) => (row.id === targetUser.id ? { ...row, role: nextRole } : row)),
    )

    try {
      const { error: updateError } = await getSupabase()
        .from('profiles')
        .update({ role: nextRole })
        .eq('id', targetUser.id)
      if (updateError) throw updateError
    } catch (roleError) {
      setUsers((current) =>
        current.map((row) =>
          row.id === targetUser.id ? { ...row, role: previousRole } : row,
        ),
      )
      setError(roleError.message || 'Could not update the role. Please try again.')
    } finally {
      setSavingId(null)
    }
  }, [])

  if (!user || !isAdmin) return null

  return (
    <AuthLayout
      wide
      title={
        <span className={styles.titleRow}>
          <ShieldIcon size={26} />
          Admin Dashboard
        </span>
      }
      subtitle="Manage members and roles for the Ethiopian Student Hub."
      onGoHome={() => onNavigate('home')}
      footer={
        <button type="button" className="auth-switch" onClick={() => onNavigate('home')}>
          Back to the site
        </button>
      }
    >
      <section aria-label="Overview" className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statIcon}>
            <UsersIcon size={20} />
          </span>
          <div>
            <span className={styles.statLabel}>Total users</span>
            <span className={styles.statValue}>{totalUsers}</span>
          </div>
        </div>
      </section>

      {error && <FormAlert variant="danger">{error}</FormAlert>}

      <section aria-label="Members" className={styles.membersSection}>
        <div className={styles.toolbar}>
          <h2 className={styles.sectionTitle}>Members</h2>
          <label className={styles.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by email or name…"
              aria-label="Search users by email or name"
            />
          </label>
        </div>

        {users === null ? (
          <p className={styles.note} role="status">
            Loading users…
          </p>
        ) : users.length === 0 ? (
          <p className={styles.note}>
            {search ? <>No users match “{search}”.</> : 'No registered users yet.'}
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Email</th>
                  <th scope="col">Registered</th>
                  <th scope="col">Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((row) => {
                  const isSelf = row.id === user.id
                  return (
                    <tr key={row.id}>
                      <td data-label="User">
                        <span className={styles.userCell}>
                          <span className={styles.avatar} aria-hidden="true">
                            {getInitials(row.full_name || row.email || '?')}
                          </span>
                          <span className={styles.userName}>{row.full_name || '—'}</span>
                        </span>
                      </td>
                      <td data-label="Email">{row.email || '—'}</td>
                      <td data-label="Registered">{formatDate(row.created_at)}</td>
                      <td data-label="Role">
                        <span className={styles.roleCell}>
                          <span
                            className={`${styles.roleBadge} ${
                              row.role === 'admin' ? styles.roleAdmin : styles.roleUser
                            }`}
                          >
                            {row.role === 'admin' ? 'Admin' : 'User'}
                          </span>
                          <select
                            className={styles.roleSelect}
                            value={row.role}
                            disabled={isSelf || savingId !== null}
                            onChange={(event) => changeRole(row, event.target.value)}
                            aria-label={`Change role for ${row.email || 'user'}`}
                            title={isSelf ? 'You cannot change your own role' : undefined}
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {users !== null && users.length > 0 && users.length < totalUsers && (
          <p className={styles.note}>
            Showing {users.length} of {totalUsers} users — refine your search to narrow the list.
          </p>
        )}
      </section>
    </AuthLayout>
  )
}
