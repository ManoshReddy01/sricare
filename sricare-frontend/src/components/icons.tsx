import type { ReactNode, SVGProps } from 'react'

function make(children: ReactNode) {
  return function Icon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        {children}
      </svg>
    )
  }
}

export const SearchIcon = make(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.3-4.3" />
  </>
)
export const ArrowRightIcon = make(<path d="M5 12h14M13 6l6 6-6 6" />)
export const ChevronRightIcon = make(<path d="M9 6l6 6-6 6" />)
export const UsersIcon = make(
  <>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M16 14.2c3 .2 5 2.4 5 5.8" />
  </>
)
export const UserIcon = make(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
  </>
)
export const BankIcon = make(<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18" />)
export const HospitalIcon = make(
  <>
    <rect x="5" y="3" width="14" height="18" rx="1.5" />
    <path d="M12 8v6M9 11h6M10 21v-4h4v4" />
  </>
)
export const HeartIcon = make(
  <path d="M12 20s-7-4.6-9.3-9C1 7.4 2.4 4 5.8 3.4 8 3 10.2 4 12 6.6 13.8 4 16 3 18.2 3.4c3.4.6 4.8 4 3.1 7.6C19 15.4 12 20 12 20Z" />
)
export const DropIcon = make(<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />)
export const ShieldCheckIcon = make(
  <>
    <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3Z" />
    <path d="M8.5 12l2.5 2.5L16 9.5" />
  </>
)
export const PlusCircleIcon = make(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </>
)
export const PlusIcon = make(<path d="M12 5v14M5 12h14" />)
export const MinusIcon = make(<path d="M5 12h14" />)
export const BellIcon = make(
  <>
    <path d="M6 9a6 6 0 1 1 12 0c0 6 2.500 7.500 2.500 7.500h-17S6 15 6 9Z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </>
)
export const MouseIcon = make(
  <>
    <rect x="7" y="3" width="10" height="18" rx="5" />
    <path d="M12 7v4" />
  </>
)
export const FileIcon = make(
  <>
    <path d="M7 3h7l5 5v13H7V3Z" />
    <path d="M14 3v5h5M10 13h6M10 17h6" />
  </>
)
export const PinIcon = make(
  <>
    <path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21Z" />
    <circle cx="12" cy="9.500" r="2.500" />
  </>
)
export const VolumeOnIcon = make(
  <>
    <path d="M4 9v6h4l5 4V5L8 9H4Z" />
    <path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11" />
  </>
)
export const VolumeOffIcon = make(
  <>
    <path d="M4 9v6h4l5 4V5L8 9H4Z" />
    <path d="M17 9l5 6M22 9l-5 6" />
  </>
)
export const ClockIcon = make(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>
)
export const LogoutIcon = make(
  <>
    <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
    <path d="M16 8l4 4-4 4M20 12H9" />
  </>
)
export const CheckIcon = make(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const AlertIcon = make(
  <>
    <path d="M12 3l10 18H2L12 3Z" />
    <path d="M12 10v5M12 18v.5" />
  </>
)
export const StethoscopeIcon = make(
  <>
    <path d="M6 3v6a4 4 0 0 0 8 0V3" />
    <path d="M10 13v2a5 5 0 0 0 10 0v-1" />
    <circle cx="20" cy="12" r="2" />
  </>
)
export const MapIcon = make(
  <>
    <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z" />
    <path d="M9 4v14M15 6v14" />
  </>
)
export const MedalIcon = make(
  <>
    <circle cx="12" cy="14" r="5" />
    <path d="M8.500 3l3.500 6 3.500-6" />
  </>
)

export const ChatIcon = make(
  <path d="M21 12a8 8 0 0 1-11.600 7.100L4 20.500l1.400-4.800A8 8 0 1 1 21 12Z" />
)
export const CloseIcon = make(<path d="M6 6l12 12M18 6L6 18" />)
export const SendIcon = make(<path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7Z" />)

export const CalendarIcon = make(
  <>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </>
)
export const MapPinIcon = make(
  <>
    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>
)
export const ShareIcon = make(
  <>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="M8.59 13.51L12 17l3.41-3.49M15.5 12H6.5M21.5 5.5a3 3 0 1 1-6 0M21.5 18.5a3 3 0 1 1-6 0" />
  </>
)
export const ForwardIcon = make(
  <>
    <path d="M17 18l5-5-5-5M3 18h14" />
  </>
)

export const MicIcon = make(
  <>
    <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </>
)
export const MicOffIcon = make(
  <>
    <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </>
)
export const GlobeIcon = make(
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M2 12h20" />
    <path d="M12 2a15.3 15.3 0 0 1 0 20" />
    <path d="M12 2a15.3 15.3 0 0 0 0 20" />
  </>
)

export const PhoneIcon = make(
  <>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </>
)