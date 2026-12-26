import { useEffect, useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import { API_BASE } from '../config'
import { useLanguage } from '../context/useLanguage'
import type { Language } from '../context/languageContextDef'
import { SendIcon, CloseIcon, GlobeIcon } from '../components/icons'

interface Finding {
  key: string
  label: string
  value: number | string
  unit: string
  referenceRange: string
  status: 'NORMAL' | 'HIGH' | 'LOW'
  explanation: string
}

interface ChatMsg {
  from: 'user' | 'bot'
  text: string
  imageUrl?: string
  engine?: string
}

interface ReportResponse {
  filename?: string
  engine?: string
  ocrLinesCount?: number
  rawText?: string
  bloodGroupDetected?: string | null
  findings?: Finding[]
  abnormalCount?: number
  normalCount?: number
  reply: string
  suggestions?: string[]
}

const STATUS_BADGE: Record<string, string> = {
  HIGH: 'bg-rose-100 text-rose-700 border-rose-200',
  LOW: 'bg-amber-100 text-amber-800 border-amber-200',
  NORMAL: 'bg-emerald-100 text-emerald-700 border-emerald-200',
}

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    // Minimal markdown bold/italic renderer (safe React elements, no dangerouslySetInnerHTML)
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={j} className="font-semibold text-ink">
                {part.slice(2, -2)}
              </strong>
            )
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <em key={j} className="text-slate-500">
                {part.slice(1, -1)}
              </em>
            )
          }
          return <span key={j}>{part}</span>
        })}
      </p>
    )
  })
}

export default function ReportChatPage() {
  const { language, setLanguage } = useLanguage()
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      from: 'bot',
      text:
        "Welcome to **SriCare AI Report Reader**. Upload any photo or screenshot of a medical lab report (CBC, Blood Group, Blood Sugar, Kidney/Liver, Lipid, Thyroid, or prescription). I'll read the values with OCR, highlight anything **HIGH** or **LOW**, explain it simply, and answer your follow-up questions just like ChatGPT.",
    },
  ])
  const [suggestions, setSuggestions] = useState<string[]>([
    'Which values need attention?',
    'Am I eligible to donate blood?',
    'Explain hemoglobin levels',
  ])
  const [findings, setFindings] = useState<Finding[]>([])
  const [bloodGroup, setBloodGroup] = useState<string | null>(null)
  const [rawText, setRawText] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [engineUsed, setEngineUsed] = useState('')

  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  const selectFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setMessages((m) => [
        ...m,
        { from: 'bot', text: 'Please upload a valid **image file** (PNG, JPG, JPEG, WEBP, or BMP).' },
      ])
      return
    }
    const url = URL.createObjectURL(file)
    setPendingFile(file)
    setPreviewUrl(url)
    setFileName(file.name)
    void analyzeFile(file, url, '')
  }

  const analyzeFile = async (file: File, imgUrl: string, question: string) => {
    setBusy(true)
    setSuggestions([])
    setMessages((m) => [
      ...m,
      {
        from: 'user',
        text: question || `Please read and explain this report: **${file.name}**`,
        imageUrl: imgUrl,
      },
    ])
    setInput('')

    try {
      const form = new FormData()
      form.append('file', file)
      form.append('question', question)
      form.append('language', language)

      const res = await fetch(`${API_BASE}/api/ml/report/analyze`, {
        method: 'POST',
        body: form,
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.message || body.detail || 'Could not read the report image.')

      const data = body as ReportResponse
      setFindings(data.findings ?? [])
      setBloodGroup(data.bloodGroupDetected ?? null)
      setRawText(data.rawText ?? '')
      setEngineUsed(data.engine ?? '')
      setMessages((m) => [...m, { from: 'bot', text: data.reply, engine: data.engine }])
      setSuggestions(data.suggestions ?? [])
      setPendingFile(null)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Report analysis failed.'
      setMessages((m) => [
        ...m,
        {
          from: 'bot',
          text: `**Could not analyze image:** ${msg}\nMake sure the Python ML service is running on port \`8001\`.`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const sendMessage = async (raw: string) => {
    const q = raw.trim()
    if (!q || busy) return

    if (pendingFile && previewUrl) {
      await analyzeFile(pendingFile, previewUrl, q)
      return
    }

    setMessages((m) => [...m, { from: 'user', text: q }])
    setInput('')
    setSuggestions([])
    setBusy(true)

    try {
      if (rawText) {
        const res = await fetch(`${API_BASE}/api/ml/report/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText, question: q, language }),
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body.message || body.detail || 'Follow-up Q&A failed.')
        setMessages((m) => [...m, { from: 'bot', text: body.reply }])
        setSuggestions(body.suggestions ?? [])
      } else {
        const res = await fetch(`${API_BASE}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: q, latitude: null, longitude: null }),
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error('Chat service unavailable.')
        setMessages((m) => [...m, { from: 'bot', text: body.reply }])
        setSuggestions(body.suggestions ?? [])
      }
    } catch (e) {
      setMessages((m) => [
        ...m,
        { from: 'bot', text: `**Error:** ${e instanceof Error ? e.message : 'Unable to reach server.'}` },
      ])
    } finally {
      setBusy(false)
    }
  }

  const clearReport = () => {
    setPreviewUrl(null)
    setFileName('')
    setPendingFile(null)
    setFindings([])
    setBloodGroup(null)
    setRawText('')
    setEngineUsed('')
  }

  const abnormalCount = findings.filter((f) => f.status !== 'NORMAL').length
  const normalCount = findings.filter((f) => f.status === 'NORMAL').length

  return (
    <AppShell
      title="AI Medical Report Reader"
      subtitle="Upload lab report photos — OCR extraction + ChatGPT-style explanations & follow-up Q&A"
      width="xl"
      back={{ to: '/dashboard', label: 'Dashboard' }}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Upload & Structured Lab Findings */}
        <div className="space-y-4 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              const f = e.dataTransfer.files?.[0]
              if (f) selectFile(f)
            }}
            className={`card cursor-pointer border-2 border-dashed p-6 text-center transition ${
              dragOver
                ? 'border-brand-500 bg-brand-50'
                : 'border-slate-300 hover:border-brand-400 hover:bg-brand-50/30'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) selectFile(f)
                e.target.value = ''
              }}
            />
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-rose-700 text-2xl text-white shadow-md shadow-brand-600/25">
              📷
            </div>
            <p className="text-sm font-bold text-ink">Upload or drop a medical report image</p>
            <p className="mt-1 text-xs text-slate-500">
              CBC, Blood Group, Glucose, HbA1c, Kidney, Liver, Lipid, Thyroid (PNG / JPG / WEBP, max 10 MB)
            </p>
            <span className="btn-primary btn-sm mt-4 inline-flex">Choose Report Image</span>
          </div>

          {previewUrl && (
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">{fileName}</p>
                  {engineUsed && (
                    <p className="text-[10px] text-slate-500">Engine: {engineUsed.replaceAll('_', ' ')}</p>
                  )}
                </div>
                <button
                  onClick={clearReport}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-ink"
                  title="Remove report"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
              <img src={previewUrl} alt="Uploaded medical report" className="max-h-60 w-full bg-slate-50 object-contain" />
            </div>
          )}

          {(findings.length > 0 || bloodGroup) && (
            <div className="card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="section-title mb-0">Extracted Lab Findings</p>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  {bloodGroup && (
                    <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-white">
                      Blood: {bloodGroup}
                    </span>
                  )}
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-700">
                    {abnormalCount} flagged
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">
                    {normalCount} normal
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {findings.map((f) => (
                  <div
                    key={f.key}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{f.label}</p>
                      <p className="text-[11px] text-slate-500">Ref: {f.referenceRange}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-extrabold text-ink">
                        {f.value} <span className="text-[10px] font-medium text-slate-500">{f.unit}</span>
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          STATUS_BADGE[f.status] || STATUS_BADGE.NORMAL
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: ChatGPT-style Conversation Panel */}
        <div className="card flex h-[min(42rem,calc(100vh-11rem))] flex-col overflow-hidden lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-brand-700 via-brand-800 to-ink px-5 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-lg">🤖</span>
              <div>
                <p className="text-sm font-bold text-white">SriCare AI Report Assistant</p>
                <p className="text-[11px] text-brand-100">
                  {rawText ? 'Report loaded in memory — ask follow-up questions' : 'Ready to read uploaded images'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1">
              <GlobeIcon className="h-3.5 w-3.5 text-white" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="bg-transparent text-xs font-medium text-white focus:outline-none"
                aria-label="Reply language"
              >
                <option value="en" className="text-ink">English</option>
                <option value="hi" className="text-ink">हिंदी</option>
                <option value="te" className="text-ink">తెలుగు</option>
              </select>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-[#faf7f7] p-5">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                    m.from === 'user'
                      ? 'rounded-br-sm bg-brand-600 text-white'
                      : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-700'
                  }`}
                >
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Uploaded report thumbnail"
                      className="mb-2 max-h-40 rounded-xl border border-white/30 object-contain"
                    />
                  )}
                  <div className="space-y-1">{m.from === 'bot' ? renderFormattedText(m.text) : <p>{m.text.replaceAll('**', '')}</p>}</div>
                  {m.from === 'bot' && m.engine && (
                    <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
                      Analyzed with {m.engine.replaceAll('_', ' ')}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" />
                    Reading report &amp; generating explanation…
                  </span>
                </div>
              </div>
            )}

            {!busy && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void sendMessage(s)}
                    className="rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-xs font-medium text-brand-700 shadow-sm transition hover:bg-brand-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage(input)
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload report image"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-lg text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              📎
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your report or blood health…"
              className="input rounded-full"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-md shadow-brand-600/30 transition hover:bg-brand-700 disabled:opacity-50"
            >
              <SendIcon className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  )
}
