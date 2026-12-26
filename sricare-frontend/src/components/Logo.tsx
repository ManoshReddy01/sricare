import { Link } from 'react-router-dom'

export function LogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 58C14 44 4 33 4 21C4 12 11 6 19 6C25 6 29.5 9 32 14C34.5 9 39 6 45 6C53 6 60 12 60 21C60 33 50 44 32 58Z"
        fill="#d10f1f"
      />
      <path
        d="M32 21C32 21 22.5 31.5 22.5 38.5A9.5 9.5 0 0 0 41.5 38.5C41.5 31.5 32 21 32 21Z"
        fill="#ffffff"
      />
      <path
        d="M27.500 39A4.500 4.500 0 0 0 31.500 43.500"
        fill="none"
        stroke="#d10f1f"
        strokeOpacity="0.4"
        strokeWidth="1.600"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function Logo({ size = 'md', to = '/' }: { size?: 'sm' | 'md'; to?: string }) {
  const big = size === 'md'
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <LogoMark className={big ? 'h-11 w-11' : 'h-8 w-8'} />
      <span className="leading-none">
        <span
          className={`block font-extrabold tracking-tight text-ink ${
            big ? 'text-[1.9rem]' : 'text-xl'
          }`}
        >
          SriCare
        </span>
        {big && (
          <span className="mt-1 block text-[11px] text-slate-500">
            Give Blood&nbsp;&nbsp;Save Lives
          </span>
        )}
      </span>
    </Link>
  )
}
