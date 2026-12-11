import { lazy, type ComponentType } from 'react'

export default function dynamic<Props extends object>(
  loader: () => Promise<{ default: ComponentType<Props> }>,
) {
  return lazy(loader)
}
