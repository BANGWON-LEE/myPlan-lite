import RouteMain from '@/features/route/components/RouteMain'

export default function RoutePage() {
  // console.log('qqqqq ')
  return (
    <div className="font-sans">
      <div className="min-h-screen bg-gray-50">
        {/* <RouteMap /> */}
        <RouteMain />
        {/* <RouteBottom /> */}
      </div>
    </div>
  )
}
