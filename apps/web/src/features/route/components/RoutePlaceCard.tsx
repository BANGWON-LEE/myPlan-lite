import type { ReactNode } from 'react'
import { ArrowDown } from 'lucide-react'

export function RoutePlaceCard({
  children,
  unavailable = false,
  selectable = false,
}: {
  children: ReactNode
  unavailable?: boolean
  selectable?: boolean
}) {
  return (
    <div
      className={`flex h-full overflow-hidden rounded-2xl shadow-md ${unavailable ? 'bg-slate-300' : 'bg-white'} ${selectable ? 'cursor-pointer transition-all duration-300 hover:shadow-lg' : ''}`}
    >
      {children}
    </div>
  )
}

export function RoutePlaceCardHeading({
  index,
  children,
}: {
  index: number
  children: ReactNode
}) {
  return (
    <div className="mb-1 flex items-center gap-2">
      <span className="text-sm font-semibold text-indigo-600">
        #{(index + 1).toString().padStart(2, '0')}
      </span>
      <h3 className="font-bold text-gray-900">{children}</h3>
    </div>
  )
}

export function RoutePlaceArrow() {
  return (
    <div className="flex justify-center py-1" aria-hidden="true">
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 shadow-sm">
        <ArrowDown className="h-5 w-5" />
      </div>
    </div>
  )
}
