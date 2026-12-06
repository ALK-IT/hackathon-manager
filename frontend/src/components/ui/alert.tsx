import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const alertVariants = cva(
  'relative w-full rounded-lg border px-4 py-4 text-base [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current',
  {
    variants: {
      variant: {
        info: 'border-primary/50 bg-accent text-accent-foreground',
        error: 'border-destructive/50 bg-destructive/10 text-destructive',
        success: 'border-success/50 bg-success/10 text-success-foreground',
        warning: 'border-warning/50 bg-warning/10 text-warning-foreground',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  },
)

export interface AlertProps
  extends React.ComponentProps<'div'>,
    VariantProps<typeof alertVariants> {}

function Alert({ className, variant = 'info', role, ...props }: AlertProps) {
  return (
    <div
      role={role ?? (variant === 'error' ? 'alert' : 'status')}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Alert, alertVariants }
