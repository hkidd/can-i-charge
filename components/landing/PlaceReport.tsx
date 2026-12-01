import { MapPin, ArrowUpRight, ChevronDown } from 'lucide-react'
import { getScoreLabel } from '@/lib/map-utils'
import type { MapSearchResult } from '@/lib/api-validation'
import type { CityOutline } from '@/components/AddressSearch'

function Boundary({ outline }: { outline: CityOutline }) {
    const [west, south, east, north] = outline.bounds
    const horizontalScale = Math.cos((north + south) * Math.PI / 360)
    const width = (east - west) * horizontalScale
    const height = north - south
    if (width <= 0 || height <= 0) return null
    const polygons = outline.geometry.type === 'Polygon' ? [outline.geometry.coordinates] : outline.geometry.coordinates
    return <svg viewBox={`-2 -2 ${100 * width / height + 4} 104`} aria-hidden="true">
        {polygons.map((polygon, i) => <path key={i} fillRule="evenodd" d={polygon.map(ring =>
            'M' + ring.map(([lng, lat]) => ((lng - west) * horizontalScale * 100 / height).toFixed(2) + ',' +
                ((north - lat) * 100 / height).toFixed(2)).join(' ') + 'Z').join(' ')} />)}
    </svg>
}

export default function PlaceReport({ result, outline }: { result: MapSearchResult; outline: CityOutline | null }) {
    const { location, score, coordinates, evidence, data_quality } = result
    const mapUrl = '/explore?' + new URLSearchParams({ lat: String(coordinates.lat), lng: String(coordinates.lng) })
    return <article className="place-report" aria-label={'Readiness for ' + location}>
        <div className="report-bar"><span><i /> EV READINESS</span><small>Local score</small></div>
        <div className="report-face">
            <h2><MapPin size={18} /> {location}</h2>
            <div className="atlas-shape" aria-hidden="true">
                {outline ? <Boundary outline={outline} /> : <MapPin size={68} />}
            </div>
            <div className="report-value">{score ?? '—'}<small>/ 100</small></div>
            <p className="report-rating">{getScoreLabel(score)}</p>
            <div className="report-meter" aria-hidden="true"><i style={{ width: (score ?? 0) + '%' }} /></div>
            <div className="scale-ends"><span>Lower readiness</span><span>Higher readiness</span></div>
        </div>
        <div className="report-facts">{[['Level 2 ports', evidence?.level2_ports], ['Fast ports', evidence?.fast_ports]].map(([label, count]) =>
            <div key={label}><span>{label}</span><strong>{typeof count === 'number' ? count.toLocaleString('en-US') : '—'}</strong></div>)}</div>
        <details key={location} className="report-details"><summary>Why this score? <ChevronDown size={16}/></summary>
            <p>{score === null ? data_quality?.message || 'There is too little data to rate this area.' : evidence ?
                `The model estimates this area needs about ${Math.round(evidence.target_level2_ports).toLocaleString('en-US')} Level 2 ports and ${Math.round(evidence.target_fast_ports).toLocaleString('en-US')} fast ports. Meeting both targets earns 100.` : result?.message}</p>
        </details>
        {result.embedQuery && <a className="report-link" href={'/publisher?' + result.embedQuery}>Embed this score <ArrowUpRight size={17}/></a>}
        <a className="report-link" href={mapUrl}>See this area on the map <ArrowUpRight size={17}/></a>
    </article>
}
