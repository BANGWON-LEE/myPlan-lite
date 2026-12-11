import { useId, useState } from 'react'
import { BusFront } from 'lucide-react'
import PurposeCard from '@/features/ui/PurposeCard/PurposeCard'
import type { usePurposeCardbtn } from '@/features/ui/PurposeCard/PurposeCard.logic'

export default function PurposeGrid({
  purposes,
  transitOptions,
  clearTransit,
}: Pick<ReturnType<typeof usePurposeCardbtn>, 'purposes' | 'transitOptions' | 'clearTransit'>) {
  const selectedTransit = transitOptions.find(option => option.isActive)
  const [isTransitOpen, setIsTransitOpen] = useState(!!selectedTransit)
  const optionsId = useId()
  const TransitIcon = selectedTransit?.icon ?? BusFront

  return (
    <div className="mb-8 grid grid-cols-2 items-start gap-4">
      {purposes.map(({ key, ...purpose }) => (
        <PurposeCard key={key} {...purpose} />
      ))}
      <div className={`relative h-28 rounded-2xl border-2 ${
        selectedTransit ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg' : 'border-gray-100 bg-white text-gray-700'
      }`}>
        {selectedTransit && (
          <span className="pointer-events-none absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-gray-900 shadow-sm">
            {selectedTransit.selectedIndex + 1}
          </span>
        )}
        <button
          type="button"
          aria-label={isTransitOpen ? '대중교통 닫기 및 선택 해제' : '대중교통'}
          aria-expanded={isTransitOpen}
          aria-controls={optionsId}
          className={`grid w-full content-start justify-items-center gap-2 rounded-2xl pt-6 text-sm font-semibold ${isTransitOpen ? 'h-[68px]' : 'h-full'}`}
          onClick={() => {
            if (isTransitOpen) clearTransit()
            setIsTransitOpen(!isTransitOpen)
          }}
        >
          <TransitIcon className="h-8 w-8" aria-hidden="true" />
          {!isTransitOpen && <span>대중교통</span>}
        </button>
        <div id={optionsId} className="absolute inset-x-2 bottom-2" role="group" aria-label="대중교통 종류" hidden={!isTransitOpen}>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-indigo-50 p-0.5">
            {transitOptions.map(option => (
              <button
                key={option.key}
                type="button"
                aria-pressed={option.isActive}
                className={`rounded-lg px-1 py-1.5 text-xs font-semibold ${
                  option.isActive ? 'bg-indigo-700 text-white' : 'text-indigo-900 hover:bg-indigo-100'
                }`}
                onClick={() => option.onClick(option.id)}
              >
                {option.key === 'subwayStation' ? '지하철' : option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
