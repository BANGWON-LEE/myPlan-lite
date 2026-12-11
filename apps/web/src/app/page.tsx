import type { Metadata } from 'next'
import PlanHome from '@/features/plan/components/PlanHome'
import PwaInstallNotice from '@/features/platform/pwa/PwaInstallNotice'
import InlineSocialLogin from '@/features/auth/components/InlineSocialLogin'

export const metadata: Metadata = {
  title: '마이 플랜 | 목적에 맞는 최적 루트',
  description: '목적에 맞는 최적 루트를 빠르게 추천받아 이동 시간을 줄이세요.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: '마이 플랜 | 목적에 맞는 최적 루트',
    description:
      '목적에 맞는 최적 루트를 빠르게 추천받아 이동 시간을 줄이세요.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: '마이 플랜 | 목적에 맞는 최적 루트',
    description:
      '목적에 맞는 최적 루트를 빠르게 추천받아 이동 시간을 줄이세요.',
  },
}

export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '마이 플랜',
    description:
      '목적에 맞는 최적 루트를 빠르게 추천받아 이동 시간을 줄이세요.',
    applicationCategory: 'TravelApplication',
    operatingSystem: 'Web',
  }

  return (
    <PlanHome
      metadataScript={
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      }
      installNotice={<PwaInstallNotice />}
      socialLogin={<InlineSocialLogin />}
    />
  )
}
