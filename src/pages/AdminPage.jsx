import { useCallback, useEffect, useState } from 'react'
import AuthLayout from '../components/auth/AuthLayout.jsx'
import UserManagement from '../components/admin/UserManagement.jsx'
import AdminContentManager from '../components/admin/AdminContentManager.jsx'
import FormAlert from '../components/form/FormAlert.jsx'
import {
  FileTextIcon,
  FlagIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  ShieldIcon,
  UsersIcon,
} from '../components/icons.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { isSupabaseConfigured, getSupabase } from '../lib/supabaseClient.js'
import styles from '../components/admin/admin.module.css'

const POST_CONFIG = {
  table: 'posts',
  singular: 'post',
  plural: 'posts',
  title: 'Posts',
  searchPlaceholder: 'Search posts by title…',
  badgeField: 'category',
  badgeLabel: 'Category',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, maxLength: 160 },
    {
      name: 'category',
      label: 'Category',
      type: 'select',
      default: 'general',
      options: [
        { value: 'general', label: 'General' },
        { value: 'scholarships', label: 'Scholarships' },
        { value: 'exams', label: 'Exams' },
        { value: 'events', label: 'Events' },
        { value: 'careers', label: 'Careers' },
      ],
    },
    { name: 'image_url', label: 'Image (optional)', type: 'image' },
    {
      name: 'content',
      label: 'Content',
      type: 'textarea',
      required: true,
      rows: 9,
      maxLength: 50000,
    },
  ],
}

const ANNOUNCEMENT_CONFIG = {
  table: 'announcements',
  singular: 'announcement',
  plural: 'announcements',
  title: 'Announcements',
  searchPlaceholder: 'Search announcements by title…',
  badgeField: 'priority',
  badgeLabel: 'Priority',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, maxLength: 160 },
    {
      name: 'priority',
      label: 'Priority',
      type: 'select',
      default: 'normal',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'important', label: 'Important' },
        { value: 'critical', label: 'Critical' },
      ],
    },
    { name: 'image_url', label: 'Image (optional)', type: 'image' },
    {
      name: 'body',
      label: 'Content',
      type: 'textarea',
      required: true,
      rows: 7,
      maxLength: 10000,
    },
  ],
}

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboardIcon },
  { id: 'users', label: 'Users', icon: UsersIcon },
  { id: 'posts', label: 'Posts', icon: FileTextIcon },
  { id: 'announcements', label: 'Announcements', icon: MegaphoneIcon },
]

export default function AdminPage({ onNavigate }) {
  const { isAdmin, isSuperAdmin } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')

  if (!isAdmin) return null

  return (
    <AuthLayout
      wide
      title={
        <span className={styles.titleRow}>
          <ShieldIcon size={26} />
          Admin Dashboard
          <span
            className={`${styles.roleBadge} ${
              isSuperAdmin ? styles.roleSuperAdmin : styles.roleAdmin
            }`}
          >
            {isSuperAdmin ? 'Super Admin' : 'Admin'}
          </span>
        </span>
      }
      subtitle={
        isSuperAdmin
          ? 'Full access — manage members and content, and grant or revoke super admin roles.'
          : 'Manage members and content for the Ethiopian Student Hub.'
      }
      onGoHome={() => onNavigate('home')}
      footer={
        <button type="button" className="auth-switch" onClick={() => onNavigate('home')}>
          Back to the site
        </button>
      }
    >
      <nav className={styles.tabsRow} aria-label="Admin sections">
        {TABS.map((tab) => {
          const IconComponent = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
            >
              <IconComponent size={16} />
              {tab.label}
            </button>
          )
        })}
      </nav>

      {activeTab === 'overview' && <AdminOverview onGo={setActiveTab} />}
      {activeTab === 'users' && <UserManagement />}
      {activeTab === 'posts' && <AdminContentManager config={POST_CONFIG} />}
      {activeTab === 'announcements' && <AdminContentManager config={ANNOUNCEMENT_CONFIG} />}
    </AuthLayout>
  )
}

const STAT_CARDS = [
  { key: 'profiles', label: 'Total users', tab: 'users', icon: UsersIcon },
  { key: 'posts', label: 'Total posts', tab: 'posts', icon: FileTextIcon },
  { key: 'announcements', label: 'Announcements', tab: 'announcements', icon: MegaphoneIcon },
  { key: 'reports', label: 'Reports', tab: 'users', icon: FlagIcon },
]

function AdminOverview({ onGo }) {
  const [stats, setStats] = useState({})
  const [error, setError] = useState(() =>
    isSupabaseConfigured ? '' : 'Supabase is not configured.',
  )
  const [loading, setLoading] = useState(isSupabaseConfigured)

  const load = useCallback(() => {
    if (!isSupabaseConfigured) return () => {}
    let active = true

    Promise.all(
      ['profiles', 'posts', 'announcements', 'reports'].map(async (table) => {
        try {
          const { count, error: countError } = await getSupabase()
            .from(table)
            .select('id', { count: 'exact', head: true })
          return [table, countError ? null : (count ?? 0)]
        } catch {
          return [table, null]
        }
      }),
    ).then((entries) => {
      if (!active) return
      setStats(Object.fromEntries(entries))
      if (entries.some(([, value]) => value === null)) {
        setError('Some tables are missing. Run supabase/admin-content-setup.sql first.')
      }
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const cleanup = load()
    return cleanup
  }, [load])

  return (
    <div className={styles.overviewWrap}>
      <div className={styles.toolbar}>
        <h2 className={styles.sectionTitle}>Overview</h2>
        <button
          type="button"
          className={styles.ghostBtn}
          onClick={() => {
            setLoading(true)
            setError('')
            load()
          }}
          disabled={loading}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && <FormAlert variant="info">{error}</FormAlert>}

      <div className={styles.statsGrid}>
        {STAT_CARDS.map((card) => {
          const IconComponent = card.icon
          const value = stats[card.key]
          return (
            <button
              key={card.key}
              type="button"
              className={styles.statCard}
              onClick={() => onGo(card.tab)}
              title={`Open ${card.label}`}
            >
              <span className={styles.statIcon}>
                <IconComponent size={20} />
              </span>
              <div>
                <span className={styles.statLabel}>{card.label}</span>
                <span className={styles.statValue}>
                  {value === undefined ? (loading ? '…' : '—') : value === null ? '—' : value}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
