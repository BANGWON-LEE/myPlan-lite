import PurposeCard from '@/features/ui/PurposeCard/PurposeCard'
import type { usePurposeCardbtn } from '@/features/ui/PurposeCard/PurposeCard.logic'
import TransitPurposeCard from './TransitPurposeCard'

export default function PurposeGrid({
  purposes,
  transitOptions,
  clearTransit,
}: Pick<
  ReturnType<typeof usePurposeCardbtn>,
  'purposes' | 'transitOptions' | 'clearTransit'
>) {
  return (
    <div className="mb-8 grid grid-cols-2 items-start gap-4">
      {purposes.map(({ key, ...purpose }) => (
        <PurposeCard key={key} {...purpose} />
      ))}
      <TransitPurposeCard transitOptions={transitOptions} clearTransit={clearTransit} />
    </div>
  )
}
