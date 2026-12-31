import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Calendar, ClipboardList, Menu, ShieldCheck, X } from 'lucide-react'
import LogoMark from './LogoMark'
import ThemeToggle from './ThemeToggle'

const NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Barbers', href: '#barbers' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Hours', href: '#hours' },
]

export default function Navbar({ transparentOnTop = false }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const isHome = location.pathname === '/'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  const useHeroLightText = transparentOnTop && !scrolled && !menuOpen

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        useHeroLightText
          ? 'border-b border-[#FBF7EE]/15 bg-gradient-to-b from-[#141711]/70 to-transparent text-[#FBF7EE]'
          : 'border-b border-[var(--header-border)] bg-[var(--header-bg-solid)] text-[var(--header-text)] backdrop-blur-xl shadow-[0_6px_28px_-12px_rgba(34,32,28,0.18)]'
      }`}
    >
      <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="SharpCut Studio Home" className="focus:outline-none">
          <LogoMark onDark={useHeroLightText} />
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {isHome ? (
            NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors ${
                  useHeroLightText
                    ? 'text-[#EFE8DA] hover:text-[#FBF7EE]'
                    : 'text-[var(--header-muted)] hover:text-[var(--heading)]'
                }`}
              >
                {item.label}
              </a>
            ))
          ) : (
            <Link
              to="/"
              className={`text-sm font-medium transition-colors ${
                useHeroLightText
                  ? 'text-[#EFE8DA] hover:text-[#FBF7EE]'
                  : 'text-[var(--header-muted)] hover:text-[var(--heading)]'
              }`}
            >
              Home
            </Link>
          )}
          <span
            aria-hidden="true"
            className={`h-4 w-px ${useHeroLightText ? 'bg-[#C9A762]/40' : 'bg-[var(--brass-line)]'}`}
          />
          <Link
            to="/my-booking"
            className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
              useHeroLightText
                ? 'text-[#EFE8DA] hover:text-[#FBF7EE]'
                : 'text-[var(--header-muted)] hover:text-[var(--heading)]'
            }`}
          >
            <ClipboardList className={`h-4 w-4 ${useHeroLightText ? 'text-[#C9A762]' : 'text-[var(--brass)]'}`} />
            My Booking
          </Link>
          <Link
            to="/admin"
            className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
              useHeroLightText
                ? 'text-[#EFE8DA] hover:text-[#FBF7EE]'
                : 'text-[var(--header-muted)] hover:text-[var(--heading)]'
            }`}
          >
            <ShieldCheck className={`h-4 w-4 ${useHeroLightText ? 'text-[#C9A762]' : 'text-[var(--brass)]'}`} />
            Admin
          </Link>
          <ThemeToggle onDark={useHeroLightText} />
          <Link
            to="/book"
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] ${
              useHeroLightText
                ? 'border border-[#C9A762]/50 bg-[#556B2F] text-[#FBF7EE] shadow-lg hover:bg-[#35451F]'
                : 'olive-btn'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Book your chair
          </Link>
        </nav>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle onDark={useHeroLightText} className="h-9 w-9" />
          <Link
            to="/book"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.96] ${
              useHeroLightText
                ? 'border border-[#C9A762]/50 bg-[#556B2F] text-[#FBF7EE]'
                : 'olive-btn'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Book
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
              useHeroLightText
                ? 'border-[#FBF7EE]/30 bg-[#FBF7EE]/10 text-[#FBF7EE] hover:bg-[#FBF7EE]/20'
                : 'border-[var(--brass-line)] bg-[var(--card)] text-[var(--heading)] hover:bg-[var(--primary-soft)]'
            }`}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[var(--brass-line)] bg-[var(--card)] shadow-xl md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1 px-4 pb-6 pt-3">
              {isHome ? (
                NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-2xl px-3.5 py-3 text-[15px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--primary-soft)]"
                  >
                    {item.label}
                  </a>
                ))
              ) : (
                <Link
                  to="/"
                  className="rounded-2xl px-3.5 py-3 text-[15px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--primary-soft)]"
                >
                  Back to Home
                </Link>
              )}
              <div className="brass-rule my-2" />
              <Link
                to="/my-booking"
                className="flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-[15px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--primary-soft)]"
              >
                <ClipboardList className="h-4 w-4 text-[var(--brass)]" />
                My Booking
              </Link>
              <Link
                to="/admin"
                className="flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-[15px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--primary-soft)]"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--brass)]" />
                Admin Portal
              </Link>
              <div className="pt-3">
                <Link
                  to="/book"
                  className="olive-btn flex w-full items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-semibold"
                >
                  <Calendar className="h-4 w-4" />
                  Book your chair
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
