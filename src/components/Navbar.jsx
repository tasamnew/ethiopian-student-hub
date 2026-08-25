import { useState } from 'react'
import { CloseIcon, GradCapIcon, LogoutIcon, MenuIcon, MoonIcon, SunIcon } from './icons.jsx'
import { getInitials, getUserDisplayName } from '../utils/user.js'
import { useAuth } from '../hooks/useAuth.js'
import { hapticLight } from '../lib/native.js'
import styles from './Navbar.module.css'

const NAV_LINKS = [
  { href: '#top', label: 'Home' },
  { href: '#universities', label: 'Universities' },
  { href: '#tvet', label: 'TVET Colleges' },
]

export default function Navbar({ theme, onToggleTheme, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, initializing, isAdmin, profile, signOut } = useAuth()

  function closeMenu() {
    hapticLight()
    setMenuOpen(false)
  }

  async function handleLogout() {
    closeMenu()
    try {
      await signOut()
    } catch {
      window.location.reload()
    }
    onNavigate('home')
  }

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <a href="#top" className={styles.brand} aria-label="Ethiopian Student Hub home">
          <span className={styles.logo}>
            <GradCapIcon size={21} />
          </span>
          <span className={styles.brandName}>
            Ethiopian Student <span>Hub</span>
          </span>
        </a>

        <nav className={styles.nav} aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className={styles.navLink}>
              {link.label}
            </a>
          ))}
          {!initializing && user && (
            <button
              type="button"
              className={styles.navLink}
              onClick={() => onNavigate('profile')}
            >
              My Profile
            </button>
          )}
          {!initializing && user && isAdmin && (
            <button
              type="button"
              className={`${styles.navLink} ${styles.adminLink}`}
              onClick={() => onNavigate('admin')}
            >
              Admin
            </button>
          )}
        </nav>

        {!initializing && (
          <div className={styles.authArea}>
            {user ? (
              <>
                <button
                  type="button"
                  className={styles.userChip}
                  onClick={() => {
                    closeMenu()
                    hapticLight()
                    onNavigate('dashboard')
                  }}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {getInitials(getUserDisplayName(user, profile))}
                  </span>
                  <span className={styles.userName}>{getUserDisplayName(user, profile)}</span>
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.logoutBtn}`}
                  onClick={handleLogout}
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogoutIcon size={19} />
                </button>
              </>
            ) : (
              <>
                <button type="button" className={styles.navLink} onClick={() => onNavigate('login')}>
                  Log in
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onNavigate('register')}
                >
                  Register
                </button>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          className={styles.iconBtn}
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>

        <button
          type="button"
          className={`${styles.iconBtn} ${styles.menuBtn}`}
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {menuOpen && (
        <nav id="site-menu" className={styles.mobileNav} aria-label="Mobile">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className={styles.mobileLink} onClick={closeMenu}>
              {link.label}
            </a>
          ))}
          {!initializing && (
            <div className={styles.mobileAuth}>
              {user ? (
                <>
                  <button
                    type="button"
                    className={styles.mobileLink}
                    onClick={() => {
                      closeMenu()
                      onNavigate('dashboard')
                    }}
                  >
                    My Dashboard
                  </button>
                  <button
                    type="button"
                    className={styles.mobileLink}
                    onClick={() => {
                      closeMenu()
                      onNavigate('profile')
                    }}
                  >
                    My Profile
                  </button>
                  {user && isAdmin && (
                    <button
                      type="button"
                      className={styles.mobileLink}
                      onClick={() => {
                        closeMenu()
                        onNavigate('admin')
                      }}
                    >
                      Admin Dashboard
                    </button>
                  )}
                  <button type="button" className={styles.mobileLink} onClick={handleLogout}>
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.mobileLink}
                    onClick={() => {
                      closeMenu()
                      onNavigate('login')
                    }}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className={styles.mobilePrimary}
                    onClick={() => {
                      closeMenu()
                      onNavigate('register')
                    }}
                  >
                    Create account
                  </button>
                </>
              )}
            </div>
          )}
        </nav>
      )}
    </header>
  )
}
