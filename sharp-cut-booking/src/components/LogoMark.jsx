export default function LogoMark({ compact = false, onDark = false }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
          onDark
            ? 'bg-[#7C9082] text-[#F8F9F5] ring-1 ring-[#F8F9F5]/20'
            : 'bg-[#4A5D4E] text-[#F8F9F5] dark:bg-[#9EB6A4] dark:text-[#161E18]'
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 19L19 4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M14.5 4H20V9.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <circle cx="7" cy="7" r="2.6" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="17" cy="17" r="2.6" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M9 9L15 15"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[17px] font-bold tracking-[0.04em] ${
            onDark ? 'text-[#F8F9F5]' : 'text-[var(--heading)]'
          }`}
        >
          SHARP<span className={onDark ? 'text-[#EAE5DC]' : 'text-[var(--primary)]'}>CUT</span>
        </span>
        {!compact && (
          <span
            className={`mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.24em] ${
              onDark ? 'text-[#EAE5DC]/85' : 'text-[var(--muted)]'
            }`}
          >
            Studio · Karachi
          </span>
        )}
      </span>
    </span>
  )
}
