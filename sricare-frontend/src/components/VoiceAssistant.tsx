import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE } from '../config'
import { useLanguage } from '../context/useLanguage'
import type { Language } from '../context/languageContextDef'
import { ChatIcon, CloseIcon, MicIcon, MicOffIcon, VolumeOnIcon, VolumeOffIcon, GlobeIcon, SendIcon, MapPinIcon } from './icons'

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

interface ChatMessage {
  from: 'bot' | 'user'
  text: string
  imageUrl?: string
}

interface APIChatResponse {
  reply: string
  suggestions?: string[]
}

const WELCOME_MESSAGES = {
  en: "Hi, I'm the SriCare AI assistant. I can find nearby blood banks, explain compatibility, and answer questions about donating, ranks and records. How can I help?",
  hi: "नमस्ते, मैं श्रीकेयर AI सहायक हूँ। मैं नजदीकी ब्लड बैंक ढूंढ सकता हूँ, रक्त अनुकूलता समझा सकता हूँ, और दान, रैंक व रिकॉर्ड के बारे में सवालों के जवाब दे सकता हूँ। मैं आपकी कैसे मदद कर सकता हूँ?",
  te: "నమస్తే, నేను శ్రీకేయర్ AI సహాయకుడిని. నేను సమీపంలోని రక్త బ్యాంకులను కనుగొనవచ్చు, రక్త అనుకూలతను వివరించవచ్చు, మరియు రక్తదానం, ర్యాంకులు, రికార్డుల గురించి ప్రశ్నలకు సమాధానం ఇవ్వవచ్చు. నేను మీకు ఎలా సహాయపడగలను?"
}

const SUGGESTIONS = {
  en: ['Find O- blood near me', 'Who can donate to A+?', 'How do I become a donor?', 'What are donor ranks?'],
  hi: ['मेरे पास O- रक्त ढूंढें', 'A+ को कौन दान कर सकता है?', 'मैं दाता कैसे बनूं?', 'दाता रैंक क्या हैं?'],
  te: ['నా దగ్గర O- రక్తం కనుగొనండి', 'A+ కు ఎవరు దానం చేయవచ్చు?', 'నేను దాతగా ఎలా నమోదు కావాలి?', 'దాత ర్యాంకులు ఏమిటి?']
}

const PLACEHOLDERS = {
  en: 'Type your question…',
  hi: 'अपना प्रश्न लिखें…',
  te: 'మీ ప్రశ్నను టైప్ చేయండి…',
}

export default function VoiceAssistant() {
  const { language, setLanguage } = useLanguage()
  const [open, setOpen] = useState(false)
  const [prevLang, setPrevLang] = useState<Language>(language)
  const [messages, setMessages] = useState<ChatMessage[]>([{ from: 'bot', text: WELCOME_MESSAGES[language] }])
  const [suggestions, setSuggestions] = useState<string[]>(SUGGESTIONS[language])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [listening, setListening] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)
  const [useLocation, setUseLocation] = useState(false)
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locStatus, setLocStatus] = useState('')
  const [reportRawText, setReportRawText] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  // Reset welcome message cleanly when language changes (avoids cascading effect)
  if (prevLang !== language) {
    setPrevLang(language)
    setMessages([{ from: 'bot', text: WELCOME_MESSAGES[language] }])
    setSuggestions(SUGGESTIONS[language])
  }

  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const synthRef = useRef<SpeechSynthesis | null>(typeof window !== 'undefined' ? window.speechSynthesis : null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy, open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const speak = useCallback((text: string) => {
    if (!ttsEnabled || !synthRef.current) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language === 'hi' ? 'hi-IN' : language === 'te' ? 'te-IN' : 'en-IN'
    utterance.rate = 1
    utterance.pitch = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    synthRef.current.speak(utterance)
  }, [language, ttsEnabled])

  const stopSpeaking = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel()
      setSpeaking(false)
    }
  }, [])

  const send = useCallback(async (raw: string) => {
    const text = raw.trim()
    if (!text || busy) return

    setMessages((m) => [...m, { from: 'user', text }])
    setInput('')
    setSuggestions([])
    setBusy(true)
    stopSpeaking()

    try {
      let data: APIChatResponse
      if (reportRawText) {
        const response = await fetch(`${API_BASE}/api/ml/report/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText: reportRawText, question: text, language }),
        })
        if (!response.ok) throw new Error('report qa error')
        data = await response.json()
      } else {
        const response = await fetch(`${API_BASE}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            latitude: useLocation && coords ? coords.latitude : null,
            longitude: useLocation && coords ? coords.longitude : null,
          }),
        })
        if (!response.ok) throw new Error('bad response')
        data = await response.json()
      }
      setMessages((m) => [...m, { from: 'bot', text: data.reply }])
      setSuggestions(data.suggestions ?? [])
      if (ttsEnabled) speak(data.reply.replaceAll('**', '').replaceAll('*', ''))
    } catch {
      const fallback =
        language === 'te'
          ? 'సర్వర్‌కు కనెక్ట్ కాలేకపోయాను. బ్యాకెండ్ (1027) మరియు ML సర్వీస్ (8001) రన్ అవుతున్నాయో లేదో చూడండి.'
          : language === 'hi'
          ? 'सर्वर से कनेक्ट नहीं हो सका। कृपया जांचें कि बैकएंड (1027) और ML सर्विस (8001) चल रही हैं।'
          : 'Sorry, I cannot reach the server right now. Please check that the backend is running.'
      setMessages((m) => [...m, { from: 'bot', text: fallback }])
      setSuggestions(SUGGESTIONS[language])
      if (ttsEnabled) speak(fallback)
    } finally {
      setBusy(false)
    }
  }, [busy, coords, language, reportRawText, speak, stopSpeaking, ttsEnabled, useLocation])

  const uploadReportImage = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/') || busy) return
    const preview = URL.createObjectURL(file)
    setMessages((m) => [...m, { from: 'user', text: `Analyze report: ${file.name}`, imageUrl: preview }])
    setSuggestions([])
    setBusy(true)
    stopSpeaking()
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('question', '')
      form.append('language', language)
      const res = await fetch(`${API_BASE}/api/ml/report/analyze`, { method: 'POST', body: form })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.message || body.detail || 'Could not analyze image.')
      setReportRawText(body.rawText || '')
      setMessages((m) => [...m, { from: 'bot', text: body.reply }])
      setSuggestions(body.suggestions ?? [])
      if (ttsEnabled) speak(String(body.reply || '').replaceAll('**', '').replaceAll('*', '').slice(0, 260))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Report reader unavailable.'
      setMessages((m) => [...m, { from: 'bot', text: `Could not read report image: ${msg}` }])
    } finally {
      setBusy(false)
    }
  }, [busy, language, speak, stopSpeaking, ttsEnabled])

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window === 'undefined') return
    const win = window as WindowWithSpeech
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRecognition) return
    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = language === 'hi' ? 'hi-IN' : language === 'te' ? 'te-IN' : 'en-IN'
    recognition.onresult = (event: SpeechRecognitionResultEventLike) => {
      const transcript = event.results[0][0].transcript
      setInput(transcript)
      void send(transcript)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
  }, [language, send])

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition not supported in this browser. Please use Chrome or Edge.')
      return
    }
    if (listening) {
      recognitionRef.current.stop()
      setListening(false)
    } else {
      recognitionRef.current.lang = language === 'hi' ? 'hi-IN' : language === 'te' ? 'te-IN' : 'en-IN'
      recognitionRef.current.start()
      setListening(true)
    }
  }

  const toggleLocation = () => {
    if (useLocation) {
      setUseLocation(false)
      setCoords(null)
      setLocStatus('')
      return
    }
    if (!navigator.geolocation) {
      setLocStatus('Geolocation not supported.')
      return
    }
    setLocStatus('Getting location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
        setUseLocation(true)
        setLocStatus('Location enabled')
      },
      () => {
        setUseLocation(false)
        setCoords(null)
        setLocStatus('Location denied')
      }
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    send(input)
  }

  const sendSuggestion = (s: string) => {
    send(s)
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="SriCare voice assistant"
          className="fixed bottom-24 right-4 z-[3000] flex h-[min(34rem,calc(100vh-8rem))] w-[min(22.5rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-brand-900/20 sm:right-6"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-brand-700 to-brand-900 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
                <ChatIcon className="h-6 w-6 text-brand-600" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">SriCare Voice Assistant</p>
                <p className="text-[11px] text-brand-100">Speak or type in English, Hindi, Telugu</p>
              </div>
            </div>
            {reportRawText && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800">
                <span>
                  {language === 'te'
                    ? 'రిపోర్ట్ లోడ్ అయింది — సందేహాలు అడగండి'
                    : language === 'hi'
                    ? 'रिपोर्ट लोड हो गई — सवाल पूछें'
                    : 'Report loaded — ask any test doubt'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReportRawText('')
                    setSuggestions(SUGGESTIONS[language])
                  }}
                  className="font-semibold text-emerald-700 underline hover:text-emerald-900"
                >
                  {language === 'te' ? 'క్లియర్' : language === 'hi' ? 'हटाएं' : 'Clear'}
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setTtsEnabled(!ttsEnabled); if (!ttsEnabled) stopSpeaking(); }}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                  ttsEnabled ? 'text-white hover:bg-white/15' : 'text-white/60 hover:bg-white/10'
                }`}
                title={ttsEnabled ? 'Voice replies on' : 'Voice replies off'}
              >
                {ttsEnabled ? <VolumeOnIcon className="h-5 w-5" /> : <VolumeOffIcon className="h-5 w-5" />}
              </button>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/15"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#fbf6f5] px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.from === 'user'
                      ? 'rounded-br-md bg-brand-600 text-white'
                      : 'rounded-bl-md border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {m.imageUrl && (
                    <img src={m.imageUrl} alt="Uploaded report" className="mb-2 max-h-36 rounded-lg object-contain" />
                  )}
                  <p>{m.text.replaceAll('**', '')}</p>
                </div>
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
                    onClick={() => sendSuggestion(s)}
                    className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-700 transition hover:bg-brand-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-200 bg-white p-3 space-y-2">
            {/* Language & location bar */}
            {reportRawText && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800">
                <span>
                  {language === 'te'
                    ? 'రిపోర్ట్ లోడ్ అయింది — సందేహాలు అడగండి'
                    : language === 'hi'
                    ? 'रिपोर्ट लोड हो गई — सवाल पूछें'
                    : 'Report loaded — ask any test doubt'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReportRawText('')
                    setSuggestions(SUGGESTIONS[language])
                  }}
                  className="font-semibold text-emerald-700 underline hover:text-emerald-900"
                >
                  {language === 'te' ? 'క్లియర్' : language === 'hi' ? 'हटाएं' : 'Clear'}
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <GlobeIcon className="h-4 w-4 shrink-0 text-slate-500" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="flex-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
                aria-label="Assistant language"
              >
                <option value="en">English</option>
                <option value="hi">हिंदी</option>
                <option value="te">తెలుగు</option>
              </select>
              <button
                type="button"
                onClick={toggleLocation}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  useLocation
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                }`}
                title="Share GPS location for nearest blood banks"
              >
                <MapPinIcon className="h-3.5 w-3.5" />
                {useLocation ? 'GPS On' : 'Use GPS'}
              </button>
            </div>
            {locStatus && !useLocation && (
              <p className="px-1 text-[11px] text-slate-500">{locStatus}</p>
            )}

            {/* Voice input button */}
            <button
              onClick={toggleListening}
              disabled={busy || speaking}
              className={`w-full flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                listening
                  ? 'bg-brand-600 text-white animate-pulse'
                  : 'bg-slate-100 text-brand-700 hover:bg-brand-50'
              }`}
            >
              {listening ? <MicOffIcon className="h-5 w-5" /> : <MicIcon className="h-5 w-5" />}
              {listening ? 'Listening…' : 'Tap to speak'}
            </button>

            {/* Text + image upload input */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void uploadReportImage(f)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                title="Upload medical report image"
                aria-label="Upload report image"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-base text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
              >
                📷
              </button>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={reportRawText ? 'Ask about your uploaded report…' : PLACEHOLDERS[language]}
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
        aria-label={open ? 'Close voice assistant' : 'Open SriCare voice assistant'}
        className="fixed bottom-5 right-4 z-[3000] flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-xl shadow-brand-600/40 transition hover:scale-105 hover:bg-brand-700 sm:right-6"
      >
        {open ? <CloseIcon className="h-6 w-6" /> : <ChatIcon className="h-7 w-7" />}
      </button>
    </>
  )
}