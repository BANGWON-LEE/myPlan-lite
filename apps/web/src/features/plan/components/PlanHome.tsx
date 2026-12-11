import { Navigation } from 'lucide-react'
import type { ReactNode } from 'react'
import PlanMain from './PlanMain'

export default function PlanHome({
  metadataScript,
  installNotice,
  socialLogin,
}: {
  metadataScript?: ReactNode
  installNotice?: ReactNode
  socialLogin?: ReactNode
}) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 p-6">
      {metadataScript}
      <div className="max-w-md mx-auto">
        {installNotice}
        <header className="text-center mb-12 mt-8">
          <div className="inline-block p-3 bg-indigo-600 rounded-2xl mb-4 animate-bounce">
            <Navigation className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">마이 플랜</h1>
          <p className="text-gray-600">목적에 맞는 최적 루트를 1초 만에</p>
        </header>
        {socialLogin}
        <section aria-label="루트 추천">
          <PlanMain />
        </section>
      </div>
    </main>
  )
}
