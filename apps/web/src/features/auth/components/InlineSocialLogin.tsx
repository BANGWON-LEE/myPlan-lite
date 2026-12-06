'use client'

import { ChevronDown, LogIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  apiOrigin,
  getAccessToken,
  initializeWebSession,
  logOutWebSession,
  useWebSession,
} from '../webSession'
import { toggleLoginExpanded } from './inlineSocialLoginState'
import Link from 'next/link'

const providers = [
  {
    name: 'Google',
    mark: 'G',
    className: 'border border-gray-200 bg-white text-gray-800 hover:bg-gray-50',
    markClassName: 'text-blue-600',
  },
  {
    name: 'Kakao',
    mark: 'K',
    className: 'bg-[#FEE500] text-[#191919] hover:bg-[#F5DC00]',
    markClassName: 'text-[#191919]',
  },
  {
    name: 'Naver',
    mark: 'N',
    className: 'bg-[#03C75A] text-white hover:bg-[#02B351]',
    markClassName: 'text-white',
  },
] as const

export default function InlineSocialLogin() {
  const [isExpanded, setIsExpanded] = useState(false)
  const [error, setError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const ready = useWebSession(state => state.ready)
  const user = useWebSession(state => state.user)

  useEffect(() => {
    let active = true
    function reportSessionError() {
      if (active) setError('로그인 상태를 확인하지 못했어요.')
    }
    function refreshOnFocus() {
      void getAccessToken().catch(reportSessionError)
    }

    void initializeWebSession().catch(reportSessionError)
    window.addEventListener('focus', refreshOnFocus)
    return () => {
      active = false
      window.removeEventListener('focus', refreshOnFocus)
    }
  }, [])

  async function logout() {
    setIsLoggingOut(true)
    setError('')
    try {
      await logOutWebSession()
      setIsExpanded(false)
    } catch {
      setError('로그아웃하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  if (!ready) return null

  if (user) {
    return (
      <section className="mb-8" aria-label="로그인">
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void logout()}
          className="w-full rounded-2xl bg-gray-900 px-5 py-3.5 font-semibold text-white"
        >
          {isLoggingOut ? '로그아웃 중' : '로그아웃'}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>
    )
  }

  return (
    <section className="mb-8 relative" aria-label="로그인">
      {/* <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls="social-login-options"
        onClick={() => setIsExpanded(current => toggleLoginExpanded(current))}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        <LogIn className="h-5 w-5" aria-hidden="true" />
        로그인
        <ChevronDown
          className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button> */}
      {/* {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )} */}
      {isExpanded && (
        <div
          id="social-login-options"
          className="mt-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm absolute z-10 w-full left-0 right-0"
        >
          <p className="mb-3 text-center text-sm text-gray-500">
            SNS 계정으로 간편하게 시작하세요
          </p>
          <div className="space-y-2.5 grid">
            {providers.map(provider => (
              <Link
                key={provider.name}
                href={
                  provider.name === 'Google'
                    ? `${apiOrigin}/api/auth/google/start`
                    : '#'
                }
                prefetch={false}
              >
                <button
                  type="button"
                  disabled={provider.name !== 'Google'}
                  className={`flex w-full items-center justify-center rounded-xl px-4 py-3 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${provider.className}`}
                >
                  <span
                    className={`mr-3 flex h-6 w-6 items-center justify-center text-sm font-bold ${provider.markClassName}`}
                    aria-hidden="true"
                  >
                    {provider.mark}
                  </span>
                  {provider.name}로 로그인
                </button>
              </Link>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-gray-400">
            카카오와 네이버 로그인은 준비 중입니다
          </p>
        </div>
      )}
    </section>
  )
}
