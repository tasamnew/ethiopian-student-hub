import { useCallback, useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import InstitutionsPage from './pages/InstitutionsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import { useTheme } from './hooks/useTheme.js'
import { useAuth } from './hooks/useAuth.js'
import { AuthProvider } from './context/AuthContext.jsx'
import './App.css'

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  )
}

function AppShell() {
  const { theme, toggleTheme } = useTheme()
  const { user, initializing, isAdmin, profileLoading } = useAuth()
  const [requestedView, setRequestedView] = useState('home')
  const pendingHashRef = useRef(null)

  const navigate = useCallback((nextView, options = {}) => {
    if (options.hash) pendingHashRef.current = options.hash
    setRequestedView(nextView)
  }, [])

  let view = requestedView
  if (!initializing) {
    if (requestedView === 'dashboard' && !user) view = 'login'
    else if ((requestedView === 'login' || requestedView === 'register') && user) view = 'dashboard'
    else if ((requestedView === 'profile' || requestedView === 'admin') && !user) view = 'login'
    else if (requestedView === 'admin') {
      // Route guard: only authenticated admins reach the admin dashboard.
      if (!user) view = 'login'
      else if (!profileLoading && !isAdmin) view = 'dashboard'
    }
  }

  useEffect(() => {
    if (view !== 'home') {
      window.scrollTo({ top: 0 })
      return undefined
    }
    const hash = pendingHashRef.current
    if (!hash) return undefined
    pendingHashRef.current = null
    requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return undefined
  }, [view])

  function handleShellClick(event) {
    if (view === 'home') return
    const anchor = event.target.closest('a[href^="#"]')
    if (!anchor) return
    event.preventDefault()
    navigate('home', { hash: anchor.getAttribute('href').slice(1) })
  }

  return (
    <div className="app-shell" onClick={handleShellClick}>
      <Navbar theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />
      <main>
        {view === 'home' && <InstitutionsPage />}
        {view === 'login' && <LoginPage onNavigate={navigate} />}
        {view === 'register' && <RegisterPage onNavigate={navigate} />}
        {view === 'dashboard' &&
          (initializing ? (
            <div className="view-loader" role="status">
              <span className="spinner" />
            </div>
          ) : (
            <DashboardPage onNavigate={navigate} />
          ))}
        {view === 'profile' &&
          (initializing || profileLoading ? (
            <div className="view-loader" role="status">
              <span className="spinner" />
            </div>
          ) : (
            <ProfilePage onNavigate={navigate} />
          ))}
        {view === 'admin' &&
          (initializing || profileLoading ? (
            <div className="view-loader" role="status">
              <span className="spinner" />
            </div>
          ) : isAdmin ? (
            <AdminPage onNavigate={navigate} />
          ) : null)}
      </main>
      <Footer />
    </div>
  )
}
