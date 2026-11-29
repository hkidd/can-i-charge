'use client'

import { useEffect, useState } from 'react'
import { getScoreColor, getScoreLabel } from '@/lib/map-utils'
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

const DEFAULT_CONFIG: Partial<WidgetConfig> = {
    theme: 'light',
    size: 'standard',
    showBranding: true,
    showBreakdown: false,
    borderRadius: 16,
    primaryColor: '#10b981',
}

export default function EVScoreWidget(props: WidgetConfig) {
    const config = { ...DEFAULT_CONFIG, ...props }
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

    // Theme styles
    const getThemeStyles = () => {
        if (config.theme === 'custom') {
            return {
                background: config.backgroundColor || '#ffffff',
                color: config.textColor || '#1f2937',
                primary: config.primaryColor || '#10b981',
                muted: 'rgba(0,0,0,0.5)',
                border: 'rgba(0,0,0,0.1)',
                isGlass: false,
            }
        }
        if (config.theme === 'glass') {
            return {
                background: 'rgba(255, 255, 255, 0.03)',
                color: '#ecfdf5',
                primary: '#10b981',
                muted: 'rgba(255,255,255,0.5)',
                border: 'rgba(255,255,255,0.08)',
                isGlass: true,
            }
        }
        if (config.theme === 'dark') {
            return {
                background: '#09090b',
                color: '#ecfdf5',
                primary: config.primaryColor || '#10b981',
                muted: 'rgba(255,255,255,0.5)',
                border: 'rgba(255,255,255,0.1)',
                isGlass: false,
            }
        }
        return {
            background: '#ffffff',
            color: '#1f2937',
            primary: config.primaryColor || '#10b981',
            muted: 'rgba(0,0,0,0.5)',
            border: 'rgba(0,0,0,0.1)',
            isGlass: false,
        }
    }

    const theme = getThemeStyles()

    const compact = config.size === 'compact'
    return (
        <div style={{
            width: compact ? 270 : config.size === 'detailed' ? 340 : 320,
            maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere',
            padding: compact ? 12 : 18, background: theme.background, color: theme.color,
            borderRadius: config.borderRadius, border: `1px solid ${theme.border}`,
            fontFamily: 'system-ui, sans-serif', fontSize: 13,
        }}>
            {loading ? 'Loading score…' : error ? <p role="alert">{error}</p> : data && (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <strong style={{ background: getScoreColor(data.score), color: 'white', padding: 10, borderRadius: 10, fontSize: 26 }}>
                            {data.score ?? '—'}{data.score !== null && <small style={{ fontSize: 11 }}>/100</small>}
                        </strong>
                        <div>
                            <div>EV Readiness</div>
                            <strong style={{ fontSize: 18 }}>{getScoreLabel(data.score)}</strong>
                            <div>{data.location}</div>
                        </div>
                    </div>
                    {data.data_quality?.message && <p role="note">{data.data_quality.message}</p>}
                    {!compact && config.showBreakdown && data.breakdown && [
                        { label: 'Level 2 charging', points: data.breakdown.nearby_chargers },
                        { label: 'Fast charging', points: data.breakdown.fast_charging },
                    ].map(({ label, points }) => (
                        <div key={label} style={{ marginTop: 10 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                {label}<strong>{points}/50</strong>
                            </div>
                            <progress aria-label={label} value={points} max={50} style={{ width: '100%', height: 6 }} />
                        </div>
                    ))}
                    {!compact && <details style={{ marginTop: 14 }}>
                        <summary style={{ cursor: 'pointer' }}>About this score</summary>
                        <p>{data.evidence?.summary ?? data.message}</p>
                        {data.region?.match === 'boundary' && <p>{data.chargers.within_5_miles} stations within 5 miles of this location.</p>}
                        <a href="/methodology">How scores work</a>
                    </details>}
                    {config.showBranding && <a href="https://www.canicharge.com" style={{ display: 'inline-block', marginTop: 10, fontSize: 11 }}>Can I Charge?</a>}
                </>
            )}
        </div>
    )
}
