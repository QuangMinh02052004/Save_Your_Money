import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export type ControlProps = {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

type Props = {
  label: ReactNode
  error?: string | undefined
  hint?: ReactNode
  className?: string
  /**
   * Một control (Input…) — tự gắn id + aria; hoặc hàm nhận props đó
   * (dùng khi control nằm trong <Controller>).
   */
  children: ReactElement<Record<string, unknown>> | ((props: ControlProps) => ReactNode)
}

export function FormField({ label, error, hint, className, children }: Props) {
  const id = useId()
  const descId = `${id}-desc`
  const controlProps: ControlProps = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || hint ? descId : undefined,
  }
  const control =
    typeof children === 'function'
      ? children(controlProps)
      : isValidElement(children)
        ? cloneElement(children, controlProps)
        : children

  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {control}
      {error ? (
        <p id={descId} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
