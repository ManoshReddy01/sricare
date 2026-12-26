import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '../config'
import { ChatIcon, CloseIcon, PinIcon, SendIcon } from './icons'
import { LogoMark } from './Logo'

interface Message {
  from: 'bot' | 'user'
  text: string
}

const WELCOME: Message = {
  from: 'bot',
  text:
    'Hi, I am the SriCare assistant. I can find blood banks for a blood group, explain who can donate to whom, and answer questions about donating, ranks and records.',
}

const FIRST_SUGGESTIONS = [
  'Find O- blood near me',
  'Who can donate to A+?',
  'How do I become a donor?',
  'What are donor ranks?',
]

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([WELCOME])
  const [suggestions, setSuggestions] = useState<string[]>(FIRST_SUGGESTIONS)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  const [useLocation, setUseLocation] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const coords = useRef<{ lat: number; lng: number } | null>(null)

  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy, open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const toggleLocation = () => {
    if (useLocation) {
      setUseLocation(false)
      setLocationNote('')
      coords.current = null
      return
    }
    if (!navigator.geolocation) {
      setLocationNote('Your browser does not support location.')
      return
    }
    setLocationNote('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        coords.current = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setUseLocation(true)
        setLocationNote('Using your location')
      },
      () => setLocationNote('Location access was denied.')
    )
  }

  const send = async (raw: string) => {
    const text = raw.trim()
    if (!text || busy) return

    setMessages((m) => [...m, { from: 'user', text }])
    setInput('')
    setSuggestions([])
    setBusy(true)

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          latitude: useLocation && coords.current ? coords.current.lat : null,
          longitude: useLocation && coords.current ? coords.current.lng : null,
        }),
      })
      if (!response.ok) throw new Error('bad response')
      const data: { reply: string; suggestions?: string[] } = await response.json()
      setMessages((m) => [...m, { from: 'bot', text: data.reply }])
      setSuggestions(data.suggestions ?? [])
    } catch {
      setMessages((m) => [
        ...m,
        { from: 'bot', text: 'Sorry, I cannot reach the server right now. Please check that the backend is running.' },
      ])
      setSuggestions(FIRST_SUGGESTIONS)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="SriCare assistant"
          className="fixed bottom-24 right-4 z-[3000] flex h-[min(34rem,calc(100vh-8rem))] w-[min(22.5rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-brand-900/20 sm:right-6"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-brand-700 to-brand-900 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
                <LogoMark className="h-6 w-6" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">SriCare assistant</p>
                <p className="text-[11px] text-brand-100">Ask about blood, donors and records</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/15"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#fbf6f5] px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.from === 'user'
                      ? 'rounded-br-md bg-brand-600 text-white'
                      : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {m.text}
                </p>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <p className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-400">
                  Typing…
                </p>
              </div>
            )}

            {!busy && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-700 transition hover:bg-brand-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-200 bg-white p-3">
            <button
              onClick={toggleLocation}
              className={`mb-2 flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                useLocation
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 text-slate-500 hover:border-brand-300 hover:text-brand-700'
              }`}
            >
              <PinIcon className="h-3.5 w-3.5" />
              {locationNote || 'Use my location to find the nearest blood'}
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                send(input)
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your question…"
                className="input rounded-full"
                aria-label="Message"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-md shadow-brand-600/30 transition hover:bg-brand-700 disabled:opacity-50"
              >
                <SendIcon className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close assistant' : 'Open SriCare assistant'}
        className="fixed bottom-5 right-4 z-[3000] flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-xl shadow-brand-600/40 transition hover:scale-105 hover:bg-brand-700 sm:right-6"
      >
        {open ? <CloseIcon className="h-6 w-6" /> : <ChatIcon className="h-7 w-7" />}
      </button>
    </>
  )
}
