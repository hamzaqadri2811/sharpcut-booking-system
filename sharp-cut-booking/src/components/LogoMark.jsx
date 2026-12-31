import { Scissors } from 'lucide-react'

export default function LogoMark({ compact = false, onDark = false }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
          onDark
            ? 'border-[#B08D4C]/55 bg-[#35451F]/80 text-[#FBF7EE]'
            : 'border-[#B08D4C]/45 bg-[#35451F] text-[#FBF7EE] dark:border-[#C9A762]/50 dark:bg-[#252B20] dark:text-[#C9A762]'
        }`}
      >
        <Scissors className="h-[18px] w-[18px] stroke-[1.75]" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[19px] font-semibold tracking-[-0.01em] ${
            onDark ? 'text-[#FBF7EE]' : 'text-[var(--heading)]'
          }`}
        >
          Sharp<span className={onDark ? 'italic text-[#C9A762]' : 'italic text-[var(--primary)]'}>Cut</span>
        </span>
        {!compact && (
          <span
            className={`mt-0.5 hidden whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.24em] sm:block ${
              onDark ? 'text-[#E3DAC8]/80' : 'text-[var(--muted)]'
            }`}
          >
            Grooming · Karachi
          </span>
        )}
      </span>
    </span>
  )
}
