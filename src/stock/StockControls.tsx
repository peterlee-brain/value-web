import { Activity } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { periods } from './charts'

export function RangeControl({
  months,
  onChange,
}: {
  months: number
  onChange: (months: number) => void
}) {
  return (
    <div className="sr-ranges" aria-label="显示期间">
      {periods.map(([label, value]) => (
        <Button
          variant="ghost"
          size="sm"
          type="button"
          key={label}
          aria-pressed={months === value}
          onClick={() => onChange(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}

export function Unavailable({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="sr-unavailable" role="status">
      <Activity size={23} strokeWidth={1.4} />
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          重新读取
        </button>
      )}
    </div>
  )
}
