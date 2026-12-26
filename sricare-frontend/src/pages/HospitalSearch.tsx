import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { ChevronRightIcon, SearchIcon } from '../components/icons'
import { API_BASE } from '../config'

interface Patient {
  patientId: number
  fullName: string
  gender: string
  dateOfBirth: string
  phone: string
  email: string
  city: string
  pincode: string
  bloodGroup: string
}

export default function HospitalSearch() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Patient[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setSearched(true)
    try {
      const response = await fetch(`${API_BASE}/api/patients/search?query=${encodeURIComponent(query)}`)
      if (response.ok) {
        setResults(await response.json())
      }
    } catch (err) {
      console.error('Search failed', err)
    } finally {
      setSearching(false)
    }
  }

  return (
    <AppShell
      title="Find a patient"
      subtitle="Search by patient name or village / city."
      back={{ to: '/dashboard', label: 'Dashboard' }}
      width="md"
    >
      <div className="card mb-6 flex items-center gap-2 p-2 pl-4">
        <SearchIcon className="h-5 w-5 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="e.g. Ranjith or Vijayawada"
          className="flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-slate-400"
        />
        <button onClick={handleSearch} disabled={searching} className="btn-primary">
          {searching ? 'Searching…' : 'Search'}
        </button>
      </div>

      {searched && !searching && results.length === 0 && (
        <p className="text-sm text-slate-400">No patients found matching “{query}”.</p>
      )}

      <div className="flex flex-col gap-3">
        {results.map((p) => (
          <button
            key={p.patientId}
            onClick={() => navigate(`/hospital/patient/${p.patientId}`)}
            className="group card flex items-center gap-4 p-4 text-left transition hover:border-brand-300 hover:shadow-md hover:shadow-brand-600/10"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-base font-bold text-brand-700">
              {p.fullName.charAt(0).toUpperCase()}
            </span>
            <span className="flex-1">
              <span className="block font-semibold text-ink">{p.fullName}</span>
              <span className="block text-xs text-slate-500">
                {p.city} · {p.phone}
              </span>
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-ink">{p.bloodGroup}</span>
            <ChevronRightIcon className="h-5 w-5 text-slate-300 transition group-hover:text-brand-600" />
          </button>
        ))}
      </div>
    </AppShell>
  )
}
