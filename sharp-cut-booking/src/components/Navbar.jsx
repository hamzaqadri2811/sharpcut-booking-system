import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Calendar, ClipboardList, Menu, ShieldCheck, X } from 'lucide-react'
import LogoMark from './LogoMark'
import ThemeToggle from './ThemeToggle'

const NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Barbers', href: '#barbers' },
  { label: 'Hours', href: '#hours' },
  { label: 'Location', href: '#location' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const isHome = location.pathname === '/'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 border-b border-[var(--header-border)] bg-[var(--header-bg)] text-[var(--header-text)] backdrop-blur-xl transition-shadow duration-300 ${
        scrolled || menuOpen ? 'shadow-[0_8px_28px_rgba(44,34,30,0.18)]' : ''
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="SharpCut Studio Home" className="focus:outline-none">
          <LogoMark onDark />
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {isHome ? (
            NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#EAE5DC] transition-colors hover:text-[#F8F9F5]"
              >
                {item.label}
              </a>
            ))
          ) : (
            <Link
              to="/"
              className="text-sm font-medium text-[#EAE5DC] transition-colors hover:text-[#F8F9F5]"
            >
              Home
            </Link>
          )}
          <Link
            to="/my-booking"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EAE5DC]/90 transition-colors hover:text-[#F8F9F5]"
          >
            <ClipboardList className="h-4 w-4 text-[#C6D6CA]" />
            My Booking
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EAE5DC]/90 transition-colors hover:text-[#F8F9F5]"
          >
            <ShieldCheck className="h-4 w-4 text-[#C6D6CA]" />
            Admin
          </Link>
          <ThemeToggle onDark />
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-full bg-[#F8F9F5] px-5 py-2.5 text-sm font-semibold text-[#4A5D4E] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAE5DC] active:scale-[0.97] dark:bg-[#9EB6A4] dark:text-[#161E18] dark:hover:bg-[#B5CABA]"
          >
            <Calendar className="h-4 w-4" />
            Book Now
          </Link>
        </nav>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle onDark className="h-9 w-9" />
          <Link
            to="/book"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9F5] px-3.5 py-2 text-xs font-semibold text-[#4A5D4E] transition-colors hover:bg-[#EAE5DC] active:scale-[0.96] dark:bg-[#9EB6A4] dark:text-[#161E18]"
          >
            <Calendar className="h-3.5 w-3.5" />
            Book
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F8F9F5]/25 bg-[#F8F9F5]/10 text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/20"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {menuOpen && (
        <div className="border-t border-[#F8F9F5]/15 bg-[var(--header-bg)] px-4 pb-6 pt-3 shadow-xl md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {isHome ? (
              NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-3 text-[15px] font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/10"
                >
                  {item.label}
                </a>
              ))
            ) : (
              <Link
                to="/"
                className="rounded-xl px-3 py-3 text-[15px] font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/10"
              >
                Back to Home
              </Link>
            )}
            <Link
              to="/my-booking"
              className="flex items-center gap-2 rounded-xl px-3 py-3 text-[15px] font-medium text-[#EAE5DC] transition-colors hover:bg-[#F8F9F5]/10 hover:text-[#F8F9F5]"
            >
              <ClipboardList className="h-4 w-4 text-[#C6D6CA]" />
              My Booking
            </Link>
            <Link
              to="/admin"
              className="flex items-center gap-2 rounded-xl px-3 py-3 text-[15px] font-medium text-[#EAE5DC] transition-colors hover:bg-[#F8F9F5]/10 hover:text-[#F8F9F5]"
            >
              <ShieldCheck className="h-4 w-4 text-[#C6D6CA]" />
              Admin Portal
            </Link>
            <div className="pt-3">
              <Link
                to="/book"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F8F9F5] px-4 py-3.5 text-sm font-semibold text-[#4A5D4E] hover:bg-[#EAE5DC] dark:bg-[#9EB6A4] dark:text-[#161E18]"
              >
                <Calendar className="h-4 w-4" />
                Book Appointment
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
