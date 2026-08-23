import { useCallback, useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import InstitutionsPage from './pages/InstitutionsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import AiAssistant from './components/ai/AiAssistant.jsx'
import { useTheme } from './hooks/useTheme.js'
import { useAuth } from './hooks/useAuth.js'
import { AuthProvider } from './context/AuthContext.jsx'
import { isNativeApp, requestCloseAiAssistant } from './lib/native.js'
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
  // Real routes live in the pathname (/admin); every other view is state-only.
  const [requestedView, setRequestedView] = useState(() =>
    window.location.pathname === '/admin' ? 'admin' : 'home',
  )
  const pendingHashRef = useRef(null)

  const navigate = useCallback((nextView, options = {}) => {
    if (options.hash) pendingHashRef.current = options.hash
    setRequestedView(nextView)
    if (nextView === 'admin') {
      if (window.location.pathname !== '/admin') window.history.pushState({}, '', '/admin')
    } else if (window.location.pathname === '/admin') {
      window.history.pushState({}, '', '/')
    }
  }, [])

  useEffect(() => {
    function handlePopState() {
      setRequestedView(window.location.pathname === '/admin' ? 'admin' : 'home')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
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

  // When a non-admin is redirected away from /admin, keep the URL in sync.
  const adminDenied =
    !initializing && !profileLoading && requestedView === 'admin' && (!user || !isAdmin)

  useEffect(() => {
    if (adminDenied && window.location.pathname === '/admin') {
      window.history.replaceState({}, '', '/')
    }
  }, [adminDenied])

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

  // Android hardware back button (native app only): close the AI panel first,
  // then leave inner views, and only exit when on the home view.
  useEffect(() => {
    if (!isNativeApp()) return undefined
    let subscription = null
    let disposed = false
    import('@capacitor/app').then(({ App: CapApp }) => {
      if (disposed) return
      CapApp.addListener('backButton', () => {
        if (requestCloseAiAssistant()) return
        if (view !== 'home') navigate('home')
        else CapApp.exitApp()
      }).then((sub) => {
        if (disposed) sub.remove()
        else subscription = sub
      })
    })
    return () => {
      disposed = true
      subscription?.remove()
    }
  }, [view, navigate])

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
      <AiAssistant />
    </div>
  )
}
