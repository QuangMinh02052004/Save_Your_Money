import { forwardRef, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { formatNumber, parseVND } from '@/lib/format'
import { cn } from '@/lib/utils'

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> & {
  value: number | null | undefined
  onChange: (value: number | null) => void
}

/** Ô nhập tiền: bàn phím số, tự chèn dấu chấm phân cách nghìn, hiển thị ₫. */
export const MoneyInput = forwardRef<HTMLInputElement, Props>(function MoneyInput(
  { value, onChange, className, ...props },
  ref,
) {
  return (
    <div className="relative">
      <Input
        ref={ref}
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value ? formatNumber(value) : ''}
        onChange={(e) => onChange(parseVND(e.target.value))}
        className={cn('pr-9 tabular-nums', className)}
      />
      <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center">
        ₫
      </span>
    </div>
  )
})
