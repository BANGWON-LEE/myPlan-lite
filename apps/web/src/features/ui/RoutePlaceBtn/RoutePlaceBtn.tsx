export function RoutePlaceBtn(props: {
  children: React.ReactNode
  onClick: () => void
}) {
  const { children, onClick } = props

  return (
    <button
      className="h-full w-full"
      onClick={() => {
        onClick()
      }}
    >
      {children}
    </button>
  )
}
