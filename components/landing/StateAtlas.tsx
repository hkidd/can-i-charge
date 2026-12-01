import { useEffect, useState } from 'react'
import FormSelect from '@/components/FormSelect'
import { ArrowUpRight } from 'lucide-react'
import { readinessBand, readinessBands, unratedColor } from '@/lib/readiness-palette'
import { getScoreLabel } from '@/lib/map-utils'
import { US_STATES } from '@/lib/us-states'
// Simplified from the Census state boundaries in us-atlas 3.0.1, Albers projection.
import outlines from '@/data/us-state-outlines.json'

type StateScore = { state: string; score: number; level2Ports?: number; fastPorts?: number }
const unrated = { label: 'Unrated', color: unratedColor }

export default function StateAtlas() {
    const [rows, setRows] = useState<StateScore[]>([])
    const [selected, setSelected] = useState('')
    const [hovered, setHovered] = useState('')
    const [error, setError] = useState(false)
    const [attempt, setAttempt] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        let active = true
        const timer = setTimeout(() => controller.abort(), 12000)
        async function load() {
            try {
                const response = await fetch('/api/top-states?scope=all', { signal: controller.signal })
                if (!response.ok) throw new Error()
                const data: StateScore[] = await response.json()
                if (!data.length) throw new Error()
                if (active) setRows(data)
            } catch {
                if (active) setError(true)
            } finally { clearTimeout(timer) }
        }
        void load()
        return () => { active = false; clearTimeout(timer); controller.abort() }
    }, [attempt])

    const selectedRow = rows.find(row => row.state === selected)
    const scores = new Map(rows.map(row => [row.state, row.score]))
    const bands = rows.length && rows.length < outlines.length ? [...readinessBands, unrated] : readinessBands
    const selectedOutline = outlines.find(state => state.name === selected)
    const name = selected || hovered
    const score = scores.get(name) ?? null
    const place = US_STATES.find(state => state.name === selected)
    return <section className="national-atlas" aria-label="State readiness map">
        <div className="atlas-head"><h2>U.S. charging readiness</h2><span>0–100 scale</span></div>
        <svg viewBox="0 0 975 610" className="national-map" data-selected={Boolean(selectedOutline)} aria-hidden="true" onPointerLeave={() => setHovered('')}>
            {outlines.map(state => <path key={state.name} d={state.path} fillRule="evenodd"
                fill={readinessBand(scores.get(state.name) ?? null)?.color ?? unratedColor} data-state={state.name} data-hovered={hovered === state.name}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(state.name) }}
                onClick={() => { setSelected(state.name); setHovered('') }}/>)}
            {selectedOutline && <g className="atlas-selection" pointerEvents="none" aria-hidden="true">
                <path className="selection-edge" d={selectedOutline.path}/>
                <path className="selection-face" d={selectedOutline.path} fillRule="evenodd"
                    fill={readinessBand(score)?.color ?? unratedColor}/>
                <g transform={`translate(${selectedOutline.marker.join(' ')})`}>
                    <path className="selection-pin" d="M0 0 C-3 -6 -12 -13 -12 -20 A12 12 0 1 1 12 -20 C12 -13 3 -6 0 0Z"/>
                    <circle cy="-20" r="4" fill="var(--brand-graphite)"/>
                </g>
            </g>}
        </svg>
        <div className="map-legend">{bands.map(band => <span key={band.label}><i style={{ backgroundColor: band.color }}/>{band.label}</span>)}</div>
        <div className="atlas-control">
            <div className="atlas-bar-actions">
                <FormSelect aria-label="Choose a state" value={selected} onChange={event => { setSelected(event.target.value); setHovered('') }}>
                    <option value="">Choose a state</option>
                    {US_STATES.map(state => <option key={state.code} value={state.name}>{state.name}</option>)}
                </FormSelect>
                <a className="atlas-link" aria-label={place ? 'Explore ' + selected : 'Explore full map'}
                    href={place ? `/explore?lat=${place.lat}&lng=${place.lng}&view=state&state=${place.code}` : '/explore'}>
                    {place ? 'Explore state' : 'Full map'} <ArrowUpRight size={15}/>
                </a>
            </div>
            <div className="atlas-bar-result" aria-live="polite" aria-atomic="true">
                {error ? <button onClick={() => { setError(false); setAttempt(attempt + 1) }}>Retry state scores</button> :
                    !rows.length ? 'Loading scores…' : selected ? <>
                        <a className="atlas-link" href={'/publisher?state=' + place?.code}>Embed this score</a>
                        <div className="atlas-bar-score"><strong>{selectedRow ? selectedRow.score : '—'}</strong>
                            {selectedRow && <small>/ 100</small>}<span>{getScoreLabel(score)}</span></div>
                        {selectedRow?.level2Ports != null && selectedRow.fastPorts != null && <div className="atlas-bar-counts">
                            <span>{selectedRow.level2Ports.toLocaleString('en-US')} Level 2 ports</span>
                            <span>{selectedRow.fastPorts.toLocaleString('en-US')} fast ports</span>
                        </div>}
                    </> : 'Select a state to see its score'}
            </div>
        </div>
        {hovered && hovered !== selected && <span className="atlas-hover">{hovered} · {scores.get(hovered) ?? 'Unrated'}</span>}
    </section>
}
