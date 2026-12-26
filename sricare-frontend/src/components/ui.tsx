import type { ChangeEvent, ReactNode } from 'react'

type ChangeHandler = (
  e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
) => void

export function Field({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  className = '',
}: {
  label: string
  name: string
  value: string
  onChange: ChangeHandler
  placeholder?: string
  type?: string
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="input"
      />
    </div>
  )
}

export function SelectField({
  label,
  name,
  value,
  onChange,
  children,
  className = '',
}: {
  label: string
  name: string
  value: string
  onChange: ChangeHandler
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <select id={name} name={name} value={value} onChange={onChange} className="input">
        {children}
      </select>
    </div>
  )
}

export function TextAreaField({
  label,
  name,
  value,
  onChange,
  placeholder,
  rows = 3,
  className = '',
}: {
  label: string
  name: string
  value: string
  onChange: ChangeHandler
  placeholder?: string
  rows?: number
  className?: string
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        className="input"
      />
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <p className="section-title mt-6 first:mt-0">{children}</p>
}

export function Message({ text }: { text: string }) {
  if (!text) return null
  const ok = /success|created/i.test(text)
  return (
    <p
      className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${
        ok
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-red-200 bg-red-50 text-red-700'
      }`}
    >
      {text}
    </p>
  )
}

export function FormCard({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string
  subtitle?: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="card mx-auto w-full max-w-xl p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        {icon && (
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            {icon}
          </span>
        )}
        <div>
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  if (!src) return null
  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
      role="dialog"
      aria-label="Image preview"
    >
      <img src={src} alt="Record" className="max-h-full max-w-full rounded-lg bg-white" />
    </div>
  )
}
