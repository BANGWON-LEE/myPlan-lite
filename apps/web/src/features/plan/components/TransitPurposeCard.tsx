import { useId, useState } from 'react'
import { BusFront } from 'lucide-react'
import PurposeCardButton from '@/features/ui/PurposeCard/PurposeCardButton'
import type { usePurposeCardbtn } from '@/features/ui/PurposeCard/PurposeCard.logic'

export default function TransitPurposeCard({
  transitOptions,
  clearTransit,
}: Pick<ReturnType<typeof usePurposeCardbtn>, 'transitOptions' | 'clearTransit'>) {
  const selectedTransit = transitOptions.find(option => option.isActive)
  const [isTransitOpen, setIsTransitOpen] = useState(!!selectedTransit)
  const optionsId = useId()
  const TransitIcon = selectedTransit?.icon ?? BusFront

  return (
    <div
      className={`relative h-28 rounded-2xl border-2 ${
        selectedTransit
          ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg'
          : 'border-gray-100 bg-white text-gray-700'
      }`}
    >
      {selectedTransit && (
        <span className="pointer-events-none absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-gray-900 shadow-sm">
          {selectedTransit.selectedIndex + 1}
        </span>
      )}
      <PurposeCardButton
        icon={TransitIcon}
        label={isTransitOpen ? undefined : '대중교통'}
        aria-label={isTransitOpen ? '대중교통 닫기 및 선택 해제' : '대중교통'}
        aria-expanded={isTransitOpen}
        aria-controls={optionsId}
        className={`content-start pt-6 ${isTransitOpen ? 'h-[68px]' : 'h-full'}`}
        onClick={() => {
          if (isTransitOpen) clearTransit()
          setIsTransitOpen(!isTransitOpen)
        }}
      />
      <div
        id={optionsId}
        className="absolute inset-x-2 bottom-2"
        role="group"
        aria-label="대중교통 종류"
        hidden={!isTransitOpen}
      >
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-indigo-50 p-0.5">
          {transitOptions.map(option => (
            <button
              key={option.key}
              type="button"
              aria-pressed={option.isActive}
              className={`rounded-lg px-1 py-1.5 text-xs font-semibold ${
                option.isActive
                  ? 'bg-indigo-700 text-white'
                  : 'text-indigo-900 hover:bg-indigo-100'
              }`}
              onClick={() => option.onClick(option.id)}
            >
              {option.key === 'subwayStation' ? '지하철' : option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
