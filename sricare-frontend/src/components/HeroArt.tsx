// Right-hand artwork of the landing page: dark-red panel, glass blood drop with a family
// at sunset inside, red blood cells and the "Give Blood, Give Hope, Give Life" text.
//
// Pass imageSrc (for example "/hero-art.png") to show a picture instead of this SVG.

export default function HeroArt({ imageSrc }: { imageSrc?: string | null }) {
  if (imageSrc) {
    return (
      <img
        src={imageSrc}
        alt="A glass blood drop with a family watching the sunset inside it"
        className="block h-auto w-full select-none"
        draggable={false}
      />
    )
  }

  return (
    <div className="relative w-full" style={{ aspectRatio: '760 / 745' }}>
      {(
        <svg
          viewBox="0 0 760 745"
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label="A glass blood drop with a family watching the sunset inside it"
        >
          <defs>
            <linearGradient id="ha-maroon" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8f0c15" />
              <stop offset="0.55" stopColor="#5f070d" />
              <stop offset="1" stopColor="#2a0306" />
            </linearGradient>
            <radialGradient id="ha-cell-far" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#3d0408" />
              <stop offset="0.5" stopColor="#7c0b15" />
              <stop offset="1" stopColor="#b3182a" />
            </radialGradient>
            <radialGradient id="ha-cell-near" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#7a0710" />
              <stop offset="0.5" stopColor="#c0121f" />
              <stop offset="1" stopColor="#f0404c" />
            </radialGradient>
            <linearGradient id="ha-drop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e0212e" />
              <stop offset="0.5" stopColor="#b80f1b" />
              <stop offset="1" stopColor="#7d0912" />
            </linearGradient>
            <radialGradient id="ha-sky" gradientUnits="userSpaceOnUse" cx="276" cy="420" r="330">
              <stop offset="0" stopColor="#fff4c2" />
              <stop offset="0.1" stopColor="#ffd980" />
              <stop offset="0.3" stopColor="#f7a043" />
              <stop offset="0.55" stopColor="#d9432b" />
              <stop offset="0.8" stopColor="#a3151d" />
              <stop offset="1" stopColor="#6a0b13" />
            </radialGradient>
            <radialGradient id="ha-glow" gradientUnits="userSpaceOnUse" cx="279" cy="425" r="110">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#fff0b0" stopOpacity="0.7" />
              <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ha-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7a0d14" stopOpacity="0" />
              <stop offset="1" stopColor="#5a060c" stopOpacity="1" />
            </linearGradient>
            <clipPath id="ha-region">
              <path d="M170 0L760 0L760 495C650 650 460 745 274 745C130 700 6 600 10 430C14 250 150 150 170 0Z" />
            </clipPath>
            <clipPath id="ha-inner">
              <path d="M214 0C198 150 50 262 46 430C42 585 150 678 274 712C398 678 482 585 478 430C474 262 334 150 322 0Z" />
            </clipPath>
            <filter id="ha-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>

          {/* dark red panel */}
          <path
            d="M170 0L760 0L760 495C650 650 460 745 274 745C130 700 6 600 10 430C14 250 150 150 170 0Z"
            fill="url(#ha-maroon)"
          />

          {/* blood cells behind and beside the drop */}
          <g clipPath="url(#ha-region)">
            <g filter="url(#ha-blur)" opacity="0.9">
              <g transform="rotate(-25 640 150)">
                <ellipse cx="640" cy="150" rx="96" ry="68" fill="url(#ha-cell-far)" />
                <ellipse cx="640" cy="150" rx="44" ry="28" fill="#2d0306" opacity="0.55" />
              </g>
              <g transform="rotate(20 735 50)">
                <ellipse cx="735" cy="50" rx="62" ry="44" fill="url(#ha-cell-far)" />
                <ellipse cx="735" cy="50" rx="28" ry="18" fill="#2d0306" opacity="0.55" />
              </g>
              <g transform="rotate(-10 700 340)">
                <ellipse cx="700" cy="340" rx="52" ry="36" fill="url(#ha-cell-far)" />
                <ellipse cx="700" cy="340" rx="24" ry="15" fill="#2d0306" opacity="0.55" />
              </g>
            </g>
            <g transform="rotate(-35 556 652)">
              <ellipse cx="556" cy="652" rx="108" ry="68" fill="url(#ha-cell-near)" />
              <ellipse cx="556" cy="652" rx="50" ry="30" fill="#5a050b" opacity="0.6" />
            </g>
            <g transform="rotate(25 732 520)">
              <ellipse cx="732" cy="520" rx="66" ry="45" fill="url(#ha-cell-near)" />
              <ellipse cx="732" cy="520" rx="30" ry="19" fill="#5a050b" opacity="0.6" />
            </g>
            <g transform="rotate(-20 372 722)">
              <ellipse cx="372" cy="722" rx="48" ry="31" fill="url(#ha-cell-near)" />
              <ellipse cx="372" cy="722" rx="22" ry="13" fill="#5a050b" opacity="0.6" />
            </g>
          </g>

          {/* glass drop */}
          <path
            d="M190 0C174 150 22 262 14 430C8 590 132 690 274 740C416 690 516 590 510 430C502 262 356 150 344 0Z"
            fill="url(#ha-drop)"
          />

          {/* scene inside the drop */}
          <g clipPath="url(#ha-inner)">
            <rect x="0" y="0" width="760" height="745" fill="url(#ha-sky)" />
            <circle cx="279" cy="425" r="110" fill="url(#ha-glow)" />

            <ellipse cx="92" cy="440" rx="34" ry="54" fill="#7a1d1c" opacity="0.55" />
            <ellipse cx="148" cy="408" rx="26" ry="40" fill="#7a1d1c" opacity="0.5" />
            <ellipse cx="468" cy="430" rx="30" ry="48" fill="#7a1d1c" opacity="0.55" />
            <ellipse cx="424" cy="386" rx="22" ry="36" fill="#7a1d1c" opacity="0.5" />

            <path d="M352 352q9 -9 18 0q9 -9 18 0" fill="none" stroke="#4a1214" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M318 322q6 -6 12 0q6 -6 12 0" fill="none" stroke="#4a1214" strokeWidth="2" strokeLinecap="round" />

            {/* father */}
            <path d="M108 700L108 505C108 458 146 440 179 440C212 440 250 458 250 505L250 700Z" fill="#4b1d1f" />
            <circle cx="179" cy="392" r="27" fill="#2a0e10" />
            {/* mother */}
            <path d="M334 700L334 508C334 458 370 440 404 440C438 440 474 458 474 508L474 700Z" fill="#9a5a52" />
            <circle cx="404" cy="394" r="25" fill="#2a0e10" />
            <path d="M414 412C426 450 424 500 418 540" fill="none" stroke="#2a0e10" strokeWidth="13" strokeLinecap="round" />
            {/* boy */}
            <path d="M204 700L204 548C204 524 220 514 239 514C258 514 274 524 274 548L274 700Z" fill="#5e2a26" />
            <circle cx="239" cy="490" r="20" fill="#2a0e10" />
            {/* girl */}
            <path d="M282 700L282 570C282 548 298 539 314 539C330 539 346 548 346 570L346 700Z" fill="#6e3a31" />
            <circle cx="314" cy="516" r="19" fill="#2a0e10" />
            <ellipse cx="327" cy="500" rx="9" ry="5" fill="#d62839" />
            <ellipse cx="338" cy="503" rx="6" ry="4" fill="#d62839" />
            {/* arms around the children */}
            <path d="M240 566C262 580 300 580 336 566L336 596C300 608 262 608 240 596Z" fill="#4b1d1f" opacity="0.9" />

            <rect x="0" y="600" width="760" height="145" fill="url(#ha-fade)" />
          </g>

          {/* glass edge and highlight */}
          <path
            d="M190 0C174 150 22 262 14 430C8 590 132 690 274 740C416 690 516 590 510 430C502 262 356 150 344 0Z"
            fill="none"
            stroke="#ff8b86"
            strokeOpacity="0.55"
            strokeWidth="2"
          />
          <path d="M62 330C50 430 60 540 128 612" fill="none" stroke="#ffe3dc" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />

          {/* heart and caption inside the drop */}
          <path
            d="M274 262C250 241 232 226 232 206C232 191 243 182 256 182C265 182 271 187 274 195C277 187 283 182 292 182C305 182 316 191 316 206C316 226 298 241 274 262Z"
            fill="none"
            stroke="#f5b07a"
            strokeWidth="2.4"
          />
          <path d="M218 250C246 268 302 268 330 250" fill="none" stroke="#f5b07a" strokeOpacity="0.8" strokeWidth="1.4" />
          <g fontFamily="Poppins, sans-serif" fill="#f8d2b0" fontSize="15" letterSpacing="4" textAnchor="middle">
            <text x="274" y="294">TOGETHER</text>
            <text x="274" y="316">WE SAVE LIVES</text>
          </g>

          {/* right-hand text */}
          <g fontFamily="Poppins, sans-serif" fill="#f6ecec" fontSize="27" fontWeight="300" letterSpacing="5">
            <text x="514" y="202">GIVE</text>
            <text x="514" y="233">BLOOD</text>
            <text x="514" y="264">GIVE HOPE</text>
          </g>
          <text x="514" y="300" fontFamily="Poppins, sans-serif" fontSize="34" fontWeight="700" letterSpacing="3" fill="#e5222f">
            GIVE LIFE
          </text>
          <path d="M509 384L540 384L548 374L556 394L566 332L578 414L586 378L596 384L734 384" fill="none" stroke="#e5222f" strokeWidth="2" />
          <g fontFamily="Poppins, sans-serif" fill="#ead6d6" fontSize="15" fontWeight="300" letterSpacing="3.2" opacity="0.9">
            <text x="551" y="440">HEALTHIER</text>
            <text x="551" y="462">FAMILIES</text>
            <text x="551" y="485">BRIGHTER</text>
            <text x="551" y="507">TOMORROWS</text>
          </g>
        </svg>
      )}
    </div>
  )
}
