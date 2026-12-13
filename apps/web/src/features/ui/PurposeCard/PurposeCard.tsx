import { PurposeCardType } from '@/types/cardTypes'
import PurposeCardButton from './PurposeCardButton'

export default function PurposeCard({
  selectedIndex,
  id,
  icon,
  label,
  color,
  isActive,
  onClick,
}: PurposeCardType) {
  return (
    <div key={id} className="relative">
      {selectedIndex !== -1 ? (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-gray-900 shadow-sm">
          {selectedIndex + 1}
        </div>
      ) : null}
      <PurposeCardButton
        icon={icon}
        label={label}
        onClick={() => onClick(id)}
        aria-pressed={isActive}
        className={`p-6 transition-all duration-300 items-center ${
          isActive
            ? `${color} text-white shadow-lg scale-105 `
            : 'bg-white text-gray-700 hover:shadow-md border-2 border-gray-100'
        }`}
      />
    </div>
  )
}
