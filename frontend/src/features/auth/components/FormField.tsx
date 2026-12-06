import type { InputHTMLAttributes } from 'react'
import { Input, Label } from '../../../components/ui'

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function FormField({ label, error, id, className, ...inputProps }: FormFieldProps) {
  const errorId = `${id}-error`

  return (
    <div className="grid gap-2 text-left">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...inputProps}
        id={id}
        className={className}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <span id={errorId} className="text-sm text-destructive">
          {error}
        </span>
      )}
    </div>
  )
}
