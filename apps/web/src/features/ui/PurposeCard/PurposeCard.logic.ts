import { purposes } from '@/data/constant'
import { useState } from 'react'

const transitPurposes = purposes.filter(
  ({ key }) => key === 'busStop' || key === 'subwayStation',
)
const transitIds = new Set<string>(
  transitPurposes.map(({ id }) => typeof id === 'string' ? id : id[0]),
)
const selectablePurposes = purposes.filter(
  purpose => !transitPurposes.includes(purpose),
)

export function usePurposeCardbtn() {
  const [selectedPurpose, setSelectedPurpose] = useState<string[]>([])

  function togglePurpose(id: string) {
    setSelectedPurpose(previous =>
      previous.includes(id)
        ? previous.filter(purpose => purpose !== id)
        : [...previous, id],
    )
  }

  function selectTransit(id: string) {
    setSelectedPurpose(previous => {
      if (previous.includes(id)) return previous
      const selectedTransit = previous.findIndex(purpose =>
        transitIds.has(purpose),
      )
      return selectedTransit === -1
        ? [...previous, id]
        : previous.map((purpose, index) =>
            index === selectedTransit ? id : purpose,
          )
    })
  }

  function toCard(
    { id: purposeIds, key, icon, label, color }: (typeof purposes)[number],
    onClick: (id: string) => void,
  ) {
    const id = typeof purposeIds === 'string' ? purposeIds : purposeIds[0]
    const selectedIndex = selectedPurpose.indexOf(id)

    return {
      key,
      selectedIndex,
      id,
      icon,
      label,
      color,
      isActive: selectedIndex !== -1,
      onClick,
    }
  }

  return {
    purposes: selectablePurposes.map(purpose => toCard(purpose, togglePurpose)),
    transitOptions: transitPurposes.map(purpose =>
      toCard(purpose, selectTransit),
    ),
    clearTransit: () =>
      setSelectedPurpose(previous =>
        previous.filter(
          purpose => !transitIds.has(purpose),
        ),
      ),
    selectedPurpose,
  }
}
