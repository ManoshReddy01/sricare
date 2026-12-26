export default function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-brand-950 lg:block">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 600 800"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bp-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8f0c15" />
            <stop offset="0.55" stopColor="#5a070d" />
            <stop offset="1" stopColor="#25030a" />
          </linearGradient>
          <radialGradient id="bp-far" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#3d0408" />
            <stop offset="0.5" stopColor="#7c0b15" />
            <stop offset="1" stopColor="#b3182a" />
          </radialGradient>
          <radialGradient id="bp-near" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#7a0710" />
            <stop offset="0.5" stopColor="#c0121f" />
            <stop offset="1" stopColor="#f0404c" />
          </radialGradient>
        </defs>
        <rect width="600" height="800" fill="url(#bp-bg)" />
        <g transform="rotate(-25 470 120)">
          <ellipse cx="470" cy="120" rx="110" ry="76" fill="url(#bp-far)" opacity="0.9" />
          <ellipse cx="470" cy="120" rx="50" ry="31" fill="#2d0306" opacity="0.55" />
        </g>
        <g transform="rotate(18 70 90)">
          <ellipse cx="70" cy="90" rx="72" ry="50" fill="url(#bp-far)" opacity="0.8" />
          <ellipse cx="70" cy="90" rx="32" ry="20" fill="#2d0306" opacity="0.5" />
        </g>
        <g transform="rotate(-35 500 640)">
          <ellipse cx="500" cy="640" rx="130" ry="82" fill="url(#bp-near)" />
          <ellipse cx="500" cy="640" rx="60" ry="36" fill="#5a050b" opacity="0.6" />
        </g>
        <g transform="rotate(20 120 740)">
          <ellipse cx="120" cy="740" rx="84" ry="56" fill="url(#bp-near)" opacity="0.9" />
          <ellipse cx="120" cy="740" rx="38" ry="23" fill="#5a050b" opacity="0.6" />
        </g>
      </svg>

      <div className="relative flex h-full flex-col justify-center px-14 xl:px-20">
        <div className="font-light uppercase tracking-[0.3em] text-white/90">
          <p className="text-2xl">Give</p>
          <p className="text-2xl">Blood</p>
          <p className="mt-1 text-2xl">Give Hope</p>
          <p className="mt-1 text-4xl font-bold tracking-[0.2em] text-[#ff3b4a]">Give Life</p>
        </div>

        <svg viewBox="0 0 260 40" className="my-7 h-10 w-64" aria-hidden="true">
          <path
            d="M0 20H70L78 12L86 30L96 2L108 38L116 18L124 20H260"
            fill="none"
            stroke="#ff3b4a"
            strokeWidth="2"
          />
        </svg>

        <p className="text-sm font-light uppercase leading-7 tracking-[0.3em] text-white/70">
          Healthier families
          <br />
          Brighter tomorrows
        </p>
      </div>
    </div>
  )
}
