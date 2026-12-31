import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import HomePage from './pages/HomePage'
import BookingPage from './pages/BookingPage'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import MyBookingPage from './pages/MyBookingPage'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])

  return null
}

function PageFade({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen"
    >
      {children}
    </motion.div>
  )
}

export default function App() {
  const location = useLocation()

  return (
    <MotionConfig reducedMotion="user">
      <ScrollToTop />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <PageFade>
                <HomePage />
              </PageFade>
            }
          />
          <Route
            path="/book"
            element={
              <PageFade>
                <BookingPage />
              </PageFade>
            }
          />
          <Route
            path="/my-booking"
            element={
              <PageFade>
                <MyBookingPage />
              </PageFade>
            }
          />
          <Route
            path="/admin"
            element={
              <PageFade>
                <AdminLoginPage />
              </PageFade>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <PageFade>
                <AdminDashboardPage />
              </PageFade>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </MotionConfig>
  )
}
