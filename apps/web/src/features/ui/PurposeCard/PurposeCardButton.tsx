import type { LucideIcon } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'

type PurposeCardButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'type'> & {
  icon: LucideIcon
  label?: string
}

export default function PurposeCardButton({
  icon: Icon,
  label,
  className,
  ...buttonProps
}: PurposeCardButtonProps) {
  return (
    <button
      {...buttonProps}
      type="button"
      className={`grid w-full justify-items-center gap-2 rounded-2xl text-sm font-semibold ${className ?? ''}`}
    >
      <Icon className="h-8 w-8" aria-hidden="true" />
      {label && <span>{label}</span>}
    </button>
  )
}
