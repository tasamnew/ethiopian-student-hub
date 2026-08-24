import { useCallback, useEffect, useRef, useState } from 'react'
import FormAlert from '../form/FormAlert.jsx'
import { SearchIcon } from '../icons.jsx'
import { getInitials } from '../../utils/user.js'
import { formatDate } from '../../utils/format.js'
import { useAuth } from '../../hooks/useAuth.js'
import { getSupabase } from '../../lib/supabaseClient.js'
import styles from './admin.module.css'

const PAGE_SIZE = 50
const SEARCH_DELAY_MS = 350

function sanitizeSearchTerm(term) {
  // PostgREST `or=` syntax treats commas/parens as separators; strip them.
  return term.trim().replace(/[%_(),\\]/g, '')
}

export default function UserManagement() {
  const { user, isSuperAdmin } = useAuth()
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
  }, [search])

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

  return (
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

      {error && <FormAlert variant="danger">{error}</FormAlert>}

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
                const targetIsSuper = row.role === 'super_admin'
                const canEdit = !isSelf && savingId === null && (!targetIsSuper || isSuperAdmin)
                const badgeClass =
                  row.role === 'super_admin'
                    ? styles.roleSuperAdmin
                    : row.role === 'admin'
                      ? styles.roleAdmin
                      : styles.roleUser
                const badgeLabel =
                  row.role === 'super_admin' ? 'Super Admin' : row.role === 'admin' ? 'Admin' : 'User'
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
                        <span className={`${styles.roleBadge} ${badgeClass}`}>{badgeLabel}</span>
                        <select
                          className={styles.roleSelect}
                          value={row.role}
                          disabled={!canEdit}
                          onChange={(event) => changeRole(row, event.target.value)}
                          aria-label={`Change role for ${row.email || 'user'}`}
                          title={
                            isSelf
                              ? 'You cannot change your own role'
                              : targetIsSuper && !isSuperAdmin
                                ? 'Only a super admin can change this role'
                                : undefined
                          }
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                          {(isSuperAdmin || targetIsSuper) && (
                            <option value="super_admin">super_admin</option>
                          )}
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
  )
}
