interface RatingSelectorProps {
  label: string
  description: string
  value: number
  onChange: (val: number) => void
}

const SCALE_DESCRIPTIONS: Record<number, string> = {
  1: 'Needs Urgent Attention',
  2: 'Below Expectations',
  3: 'Meets Expectations',
  4: 'Exceeds Expectations',
  5: 'Exceptional',
}

export function RatingSelector({
  label,
  description,
  value,
  onChange,
}: RatingSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <span className="text-sm font-medium text-zinc-100">{label}</span>
          <p className="text-xs text-zinc-400">{description}</p>
        </div>
        <span className="shrink-0 font-mono text-xs text-sky-400">
          {value} / 5 ({SCALE_DESCRIPTIONS[value] ?? ''})
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((num) => {
          const isActive = value === num
          return (
            <button
              key={num}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(num)}
              className={`rounded-lg border py-2 text-sm font-medium transition ${
                isActive
                  ? 'border-sky-400 bg-sky-500 text-zinc-950'
                  : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900'
              }`}
            >
              {num}
            </button>
          )
        })}
      </div>

      <div className="flex justify-between text-[11px] text-zinc-500">
        <span>1 = Needs Urgent Attention</span>
        <span>3 = Meets Expectations</span>
        <span>5 = Exceptional</span>
      </div>
    </div>
  )
}
