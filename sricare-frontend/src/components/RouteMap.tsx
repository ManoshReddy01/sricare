import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

function createDotIcon(color: string, label: string, size = 26) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.38);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:11px;">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

const donorIcon = createDotIcon('#2563eb', 'D', 28)
const patientIcon = createDotIcon('#dc2626', 'P', 28)

export interface RouteTarget {
  name: string
  bloodGroup: string
  latitude: number
  longitude: number
  phone?: string
}

interface RouteStep {
  instruction: string
  distanceM: number
  durationS: number
}

interface RouteData {
  coordinates: [number, number][]
  roadDistanceKm: number
  straightDistanceKm: number
  detourFactor: number
  durationMin: number
  steps: RouteStep[]
  isFallback: boolean
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371.0
  const dLat = ((b[0] - a[0]) * Math.PI) / 180
  const dLon = ((b[1] - a[1]) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[0] * Math.PI) / 180) *
      Math.cos((b[0] * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
}

function formatManeuver(step: {
  maneuver?: { type?: string; modifier?: string }
  name?: string
}): string {
  const type = step.maneuver?.type || 'continue'
  const mod = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : ''
  const road = step.name && step.name.trim() ? ` onto ${step.name}` : ''
  if (type === 'depart') return `Start${road}`
  if (type === 'arrive') return 'Arrive at patient / hospital location'
  if (type === 'roundabout' || type === 'rotary') return `Enter roundabout${road}`
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${mod}${road}`
}

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (positions.length >= 2) {
      map.fitBounds(positions, { padding: [50, 50], maxZoom: 16 })
    }
  }, [map, positions])
  return null
}

export default function RouteMap({
  origin,
  target,
  onRouteInfo,
}: {
  origin: [number, number] | null
  target: RouteTarget | null
  onRouteInfo?: (info: { roadDistanceKm: number; durationMin: number; detourFactor: number } | null) => void
}) {
  const [route, setRoute] = useState<RouteData | null>(null)
  const [loading, setLoading] = useState(false)
  const [showSteps, setShowSteps] = useState(false)

  useEffect(() => {
    if (!origin || !target || !Number.isFinite(target.latitude) || !Number.isFinite(target.longitude)) {
      setRoute(null)
      onRouteInfo?.(null)
      return
    }

    const dest: [number, number] = [target.latitude, target.longitude]
    const straightKm = Math.max(0.05, haversineKm(origin, dest))
    let cancelled = false
    setLoading(true)
    setShowSteps(false)

    const osrmUrl =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${origin[1]},${origin[0]};${dest[1]},${dest[0]}` +
      `?overview=full&geometries=geojson&steps=true`

    fetch(osrmUrl)
      .then(async (r) => {
        if (!r.ok) throw new Error(`OSRM HTTP ${r.status}`)
        return r.json()
      })
      .then((json) => {
        if (cancelled) return
        const best = json?.routes?.[0]
        const coordsRaw: [number, number][] = best?.geometry?.coordinates || []
        if (!best || coordsRaw.length < 2) throw new Error('No road route returned')

        const coords: [number, number][] = coordsRaw.map(([lng, lat]) => [lat, lng])
        const roadKm = Math.round((best.distance / 1000) * 100) / 100
        const durationMin = Math.max(1, Math.round(best.duration / 60))
        const detour = Math.round((roadKm / straightKm) * 100) / 100
        const rawSteps = best.legs?.[0]?.steps || []
        const steps: RouteStep[] = rawSteps.map(
          (s: { maneuver?: { type?: string; modifier?: string }; name?: string; distance?: number; duration?: number }) => ({
            instruction: formatManeuver(s),
            distanceM: Math.round(s.distance || 0),
            durationS: Math.round(s.duration || 0),
          })
        )

        const data: RouteData = {
          coordinates: coords,
          roadDistanceKm: roadKm,
          straightDistanceKm: Math.round(straightKm * 100) / 100,
          detourFactor: detour,
          durationMin,
          steps,
          isFallback: false,
        }
        setRoute(data)
        onRouteInfo?.({ roadDistanceKm: roadKm, durationMin, detourFactor: detour })
      })
      .catch(() => {
        if (cancelled) return
        const estMin = Math.max(1, Math.round((straightKm * 1.25) / 0.45)) // ~27 km/h urban avg
        const fallback: RouteData = {
          coordinates: [origin, dest],
          roadDistanceKm: Math.round(straightKm * 100) / 100,
          straightDistanceKm: Math.round(straightKm * 100) / 100,
          detourFactor: 1.0,
          durationMin: estMin,
          steps: [],
          isFallback: true,
        }
        setRoute(fallback)
        onRouteInfo?.(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin?.[0], origin?.[1], target?.latitude, target?.longitude, target?.name])

  const fitPositions = useMemo<[number, number][]>(() => {
    if (!origin || !target) return []
    if (route && route.coordinates.length >= 2) return route.coordinates
    return [origin, [target.latitude, target.longitude]]
  }, [origin, target, route])

  const googleMapsUrl =
    origin && target
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin[0]},${origin[1]}&destination=${target.latitude},${target.longitude}&travelmode=driving`
      : null

  if (!origin) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-50 px-6 text-center text-sm text-slate-500">
        <span className="text-2xl">📍</span>
        <p className="font-semibold text-ink">Waiting for your live GPS location…</p>
        <p className="text-xs text-slate-400">Allow location access in your browser to see turn-by-turn road routing.</p>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <MapContainer center={origin} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors &middot; OSRM routing"
        />

        <Marker position={origin} icon={donorIcon}>
          <Popup>You (Donor)</Popup>
        </Marker>

        {target && (
          <Marker position={[target.latitude, target.longitude]} icon={patientIcon}>
            <Popup>
              <b>{target.name}</b>
              <br />
              Needs {target.bloodGroup}
            </Popup>
          </Marker>
        )}

        {route && !route.isFallback && (
          <>
            {/* Google Maps-style casing + inner route stroke */}
            <Polyline
              positions={route.coordinates}
              pathOptions={{ color: '#1e3a8a', weight: 9, opacity: 0.75, lineCap: 'round', lineJoin: 'round' }}
            />
            <Polyline
              positions={route.coordinates}
              pathOptions={{ color: '#3b82f6', weight: 5, opacity: 0.98, lineCap: 'round', lineJoin: 'round' }}
            />
          </>
        )}

        {route && route.isFallback && (
          <Polyline
            positions={route.coordinates}
            pathOptions={{ color: '#dc2626', dashArray: '8 10', weight: 4 }}
          />
        )}

        {fitPositions.length >= 2 && <FitBounds positions={fitPositions} />}
      </MapContainer>

      {/* Top floating Google Maps-style route card */}
      {target && (
        <div className="pointer-events-auto absolute left-3 right-3 top-3 z-[900] rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {loading ? (
                <p className="text-xs font-semibold text-slate-600">Calculating fastest road route…</p>
              ) : route ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-blue-700">{route.durationMin} min</span>
                    <span className="text-sm font-semibold text-ink">({route.roadDistanceKm.toFixed(2)} km)</span>
                    {!route.isFallback && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        Road · {route.detourFactor.toFixed(2)}× detour
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {route.isFallback
                      ? 'Road router unreachable — showing direct fallback. Use Google Maps below.'
                      : `Turn-by-turn driving route to ${target.name} (straight-line: ${route.straightDistanceKm.toFixed(2)} km)`}
                  </p>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {route && route.steps.length > 0 && (
                <button
                  onClick={() => setShowSteps((v) => !v)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-ink hover:bg-slate-50"
                >
                  {showSteps ? 'Hide steps' : `Directions (${route.steps.length})`}
                </button>
              )}
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-blue-700"
                >
                  Open in Google Maps ↗
                </a>
              )}
            </div>
          </div>

          {showSteps && route && route.steps.length > 0 && (
            <ol className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2 text-[11px] text-slate-700">
              {route.steps.map((s, idx) => (
                <li key={idx} className="flex items-start justify-between gap-2">
                  <span>
                    <span className="mr-1.5 font-bold text-blue-700">{idx + 1}.</span>
                    {s.instruction}
                  </span>
                  <span className="shrink-0 text-slate-400">
                    {s.distanceM >= 1000 ? `${(s.distanceM / 1000).toFixed(1)} km` : `${s.distanceM} m`}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  )
}
