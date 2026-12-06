import { purposes } from '@/data/constant'

import { useState } from 'react'

export function usePurposeCardbtn() {
  const [selectedPurpose, setSelectedPurpose] = useState<string[]>([])

  function togglePurpose(id: string) {
    setSelectedPurpose((prev: string[]) => {
      return prev.includes(id)
        ? prev.filter(category => category !== id)
        : [...prev, id]
    })
  }

  return {
    purposes: purposes.map(({ id: purposeIds, key, icon, label, color }) => {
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
        onClick: togglePurpose,
      }
    }),
    selectedPurpose,
  }
}
