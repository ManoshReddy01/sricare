import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Logo from './Logo'
import BrandPanel from './BrandPanel'

export default function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to="/" className="text-sm font-medium text-slate-500 transition hover:text-brand-700">
            ← Home
          </Link>
        </div>

        <div className="flex flex-1 items-center">
          <div className="mx-auto w-full max-w-md py-10">
            <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
            {subtitle && <p className="mb-7 mt-2 text-slate-500">{subtitle}</p>}
            {children}
          </div>
        </div>
      </div>

      <BrandPanel />
    </div>
  )
}
