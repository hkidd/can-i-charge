'use client'

import { useEffect, useState } from 'react'
import ScoreExplanation from './ScoreExplanation'
import { readinessBand, unratedColor } from '@/lib/readiness-palette'
import type { ReadinessEvidence } from '@/lib/charging-demand'
import type { ScoreDataQuality } from '@/lib/regional-score'

export interface ScoreData {
    score: number | null
    grade: string
    percentile: number | null
    message: string
    location: string
    breakdown: {
        nearby_chargers: number
        fast_charging: number
        network_diversity: number
        charging_density: number
    } | null
    chargers: {
        within_5_miles: number
        dcfast_count: number
        dcfast_within_5_miles: number
        nearest: {
            name: string | null
            distance: number
        } | null
    }
    nearest_charger_miles: number | null
    evidence?: ReadinessEvidence | null
    data_quality?: ScoreDataQuality
    region?: { name: string; type: string; match: 'requested_region' | 'boundary' }
}

export interface WidgetConfig {
    // Location (one required)
    address?: string
    zip?: string
    county?: string
    state?: string
    lat?: number
    lng?: number

    // Styling (Pro features)
    theme?: 'light' | 'dark' | 'glass' | 'custom'
    primaryColor?: string
    backgroundColor?: string
    textColor?: string
    size?: 'compact' | 'standard' | 'detailed'
    showBranding?: boolean
    showBreakdown?: boolean
    borderRadius?: number

    // API
    apiKey?: string

    // Demo mode (bypasses API fetch)
    demoData?: ScoreData
}

const dialArc = 'M19.6 78.4 A43 43 0 1 1 80.4 78.4'

const DEFAULT_CONFIG: Partial<WidgetConfig> = {
    theme: 'dark',
    size: 'standard',
    showBranding: true,
    showBreakdown: false,
    borderRadius: 8,
}

export default function EVScoreWidget(props: WidgetConfig) {
    const config = { ...DEFAULT_CONFIG, ...props }
    const [showExplanation, setShowExplanation] = useState(false)
    const [fetchedData, setData] = useState<ScoreData | null>(null)
    const [isLoading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Use props directly for dependencies to ensure proper reactivity
    const { address, zip, county, state, lat, lng, demoData, apiKey } = props

    const data = demoData ?? fetchedData
    const loading = !demoData && isLoading

    useEffect(() => {
        if (demoData) return
        const controller = new AbortController()

        async function fetchScore() {
            setLoading(true)
            setError(null)

            try {
                const params = new URLSearchParams()
                if (address) params.set('address', address)
                if (zip) params.set('zip', zip)
                if (county) params.set('county', county)
                if (state) params.set('state', state)
                if (lat) params.set('lat', lat.toString())
                if (lng) params.set('lng', lng.toString())

                if (params.toString() === '') {
                    setLoading(false)
                    return
                }

                const res = await fetch(`/api/ev-score?${params.toString()}`, {
                    signal: controller.signal,
                    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
                })
                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}))
                    throw new Error(errData.error || 'Failed to fetch score')
                }

                const result = await res.json()
                if (!controller.signal.aborted) setData(result)
            } catch (err) {
                if (controller.signal.aborted) return
                setError(err instanceof Error ? err.message : 'Failed to load')
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        }

        fetchScore()
        return () => controller.abort()
    }, [address, zip, county, state, lat, lng, demoData, apiKey])

    const dark = config.theme === 'dark' || config.theme === 'glass'
    const custom = config.theme === 'custom'
    const theme = {
        background: custom && config.backgroundColor || (dark ? '#172320' : '#f6f5ef'),
        color: custom && config.textColor || (dark ? '#f6f5ef' : '#172320'),
        primary: config.primaryColor || (dark ? '#ffca7f' : '#78501c'),
        border: dark ? '#516159' : '#bac3b9',
    }
    const band = readinessBand(data?.score ?? null)
    const compact = config.size === 'compact'
    const reading = !compact && showExplanation
    return (
        <div style={{
            width: compact ? 270 : config.size === 'detailed' ? 340 : 320,
            height: compact ? 150 : 310, display: 'flex', flexDirection: 'column', overflow: 'hidden',
            maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere',
            padding: compact ? 12 : 18, background: theme.background, color: theme.color,
            borderRadius: config.borderRadius, border: `1px solid ${theme.border}`,
            fontFamily: 'system-ui, sans-serif', fontSize: 13,
        }}>
            {loading ? 'Loading score…' : error ? <p role="alert">{error}</p> : data && (
                <>
                    <div hidden={reading} style={{ minHeight: 0, flex: 1, overflow: 'auto' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 9 }}>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ font: '600 10px/1.4 ui-monospace,monospace', letterSpacing: '.1em' }}>EV READINESS</div>
                                <strong style={{ display: 'block', margin: '5px 0 7px', fontSize: compact ? 19 : 23, lineHeight: 1.12, letterSpacing: '-.035em' }}>{data.location}</strong>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                                    <i aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: band?.color ?? unratedColor, border: '1px solid #17232055' }}/>
                                    {band?.label ?? 'Unrated'}
                                </span>
                            </div>
                            <div style={{ position: 'relative', flex: '0 1 ' + (compact ? 94 : 110) + 'px', minWidth: 68, aspectRatio: '100/90' }}>
                                <svg aria-hidden="true" viewBox="0 0 100 90" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
                                    <path d={dialArc} fill="none" stroke="currentColor" opacity=".22" strokeWidth="6"/>
                                    {data.score !== null && data.score > 0 && <path d={dialArc} fill="none" stroke={theme.primary} strokeWidth="6"
                                        pathLength="100" strokeDasharray={Math.min(100, data.score) + ' 100'}/>}
                                    <path d="M25.25 72.75 A35 35 0 1 1 74.75 72.75" pathLength="100" fill="none" stroke="currentColor" opacity=".55" strokeWidth="2" strokeDasharray=".6 4.4"/>
                                </svg>
                                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: 6, lineHeight: 1 }}>
                                    <strong style={{ fontSize: compact ? 29 : 35, letterSpacing: '-.065em', fontVariantNumeric: 'tabular-nums' }}>{data.score ?? '—'}</strong>
                                    {data.score !== null && <small style={{ font: '10px/1.3 ui-monospace,monospace' }}>/ 100</small>}
                                </div>
                            </div>
                        </div>
                        {data.data_quality?.message && <p role="note">{data.data_quality.message}</p>}
                        {!compact && config.showBreakdown && data.breakdown && [
                            { label: 'Level 2 charging', points: data.breakdown.nearby_chargers },
                            { label: 'Fast charging', points: data.breakdown.fast_charging },
                        ].map(({ label, points }) => (
                            <div key={label} style={{ marginTop: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    {label}<strong>{readinessBand(points * 2)?.label ?? 'Unrated'}</strong>
                                </div>

                            </div>
                        ))}
                    </div>
                    {!compact && <button type="button" aria-expanded={reading}
                        style={{ alignSelf: 'flex-start', flexShrink: 0, padding: '6px 2px', color: theme.primary, fontWeight: 600 }}
                        onClick={event => {
                            setShowExplanation(!reading)
                            event.currentTarget.focus({ preventScroll: true })
                        }}>
                        {reading ? '← Back to score' : 'About this score'}
                    </button>}
                    {reading && <section aria-label={`Score explanation for ${data.location}`} tabIndex={0}
                        style={{ minHeight: 0, flex: 1, overflow: 'auto', overscrollBehavior: 'contain' }}>
                        <strong>{data.location}</strong>
                        {data.evidence ? <ScoreExplanation evidence={data.evidence}/> : <p>{data.message}</p>}
                        {data.breakdown && <div>
                            <strong>Rating ranges</strong>
                            <ul style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', listStyle: 'none', padding: 0 }}>
                                {['Poor · 0–19', 'Fair · 20–29', 'Good · 30–39', 'Excellent · 40–50'].map(range => <li key={range}>{range}</li>)}
                            </ul>
                        </div>}
                        {data.region?.match === 'boundary' && <p>{data.chargers.within_5_miles} stations within 5 miles of this location.</p>}
                        <a href="/methodology">How scores work</a>
                    </section>}
                    {config.showBranding && <a href="https://www.canicharge.com" style={{ display: 'block', borderTop: '1px solid ' + theme.border, paddingTop: 8, marginTop: 12, fontSize: 12 }}>Can I Charge?</a>}
                </>
            )}
        </div>
    )
}
