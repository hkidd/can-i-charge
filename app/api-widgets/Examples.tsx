'use client'

import Script from 'next/script'
import { useRef, useState, type FormEvent } from 'react'

const site = 'https://www.canicharge.com'
const widgetScript = '/widget.js?v=1.1.0'
type PlaceType = 'state' | 'city' | 'county' | 'zip'
const examples = { state: 'WV', city: 'Austin', county: 'Travis', zip: '78701' }
const labelStyle = 'grid min-w-0 gap-2 text-sm font-medium text-slate-300'
const inputStyle = 'h-11 w-full min-w-0 rounded-md border border-slate-500 bg-slate-900 px-3 text-base text-white'
const codeStyle = 'mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm leading-6 text-slate-100'
const buttonStyle = 'mt-3 rounded-md border border-slate-500 px-4 py-2 text-sm hover:bg-slate-800'

export default function Examples() {
    const [placeType, setPlaceType] = useState<PlaceType>('state')
    const [place, setPlace] = useState('WV')
    const [state, setState] = useState('TX')
    const [query, setQuery] = useState('state=WV')
    const [compact, setCompact] = useState(false)
    const needsState = placeType === 'city' || placeType === 'county'

    function updateLocation(event: FormEvent) {
        event.preventDefault()
        const params = new URLSearchParams({ [placeType]: place.trim() })
        if (needsState) params.set('state', state.trim())
        setQuery(params.toString())
    }

    return <>
        <form onSubmit={updateLocation} className='mt-8 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <label className={labelStyle}>
                Area type
                <select className={inputStyle} value={placeType} onChange={event => {
                    const type = event.target.value as PlaceType
                    setPlaceType(type)
                    setPlace(examples[type])
                }}>
                    <option value='state'>State</option>
                    <option value='city'>City</option>
                    <option value='county'>County</option>
                    <option value='zip'>ZIP code</option>
                </select>
            </label>
            <label className={labelStyle}>
                {{ state: 'State', city: 'City', county: 'County', zip: 'ZIP code' }[placeType]}
                <input className={inputStyle} value={place} required maxLength={200}
                    pattern={placeType === 'zip' ? '[0-9]{5}' : '.*\\S.*'}
                    onChange={event => setPlace(event.target.value)} />
            </label>
            {needsState && (
                <label className={labelStyle}>
                    State
                    <input className={inputStyle} required value={state}
                        onChange={event => setState(event.target.value)} />
                </label>
            )}
            <button className='h-11 w-full rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500'>
                Update location
            </button>
        </form>
        <label className='mt-4 inline-flex items-center gap-2 text-sm text-slate-300'>
            <input type='checkbox' checked={compact} onChange={event => setCompact(event.target.checked)} />
            Compact widget
        </label>
        <LocationExample key={query + compact} query={query} compact={compact} />
    </>
}

function LocationExample({ query, compact }: { query: string; compact: boolean }) {
    const params = new URLSearchParams(query)
    const attributes: Record<string, string> = { 'data-size': compact ? 'compact' : 'standard' }
    if (!compact) attributes['data-show-breakdown'] = 'true'
    for (const [key, value] of params) attributes['data-' + key] = value
    const htmlAttributes = Object.entries(attributes).map(([key, value]) => {
        const escaped = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
        return key + '="' + escaped + '"'
    }).join(' ')
    const embed = `<div data-canicharge ${htmlAttributes}></div>\n<script defer src="${site}${widgetScript}"></script>`
    const scorePath = '/api/ev-score?' + query
    const preview = useRef<HTMLDivElement>(null)
    const [copyMessage, setCopyMessage] = useState('')
    const [response, setResponse] = useState('')
    const [loading, setLoading] = useState(false)

    function showWidget() {
        const widget = (window as Window & {
            CanICharge?: { initWidget: (element: HTMLElement) => Promise<void> }
        }).CanICharge
        if (widget && preview.current) void widget.initWidget(preview.current)
    }

    async function copyEmbed() {
        try {
            await navigator.clipboard.writeText(embed)
            setCopyMessage('Copied')
        } catch {
            setCopyMessage('Select the HTML above to copy it.')
        }
    }

    async function runExample() {
        setLoading(true)
        try {
            const result = await fetch(scorePath)
            if (!result.ok) throw new Error('Score request failed')
            const { location, score, grade, scoring_version, region } = await result.json()
            setResponse(JSON.stringify({ location, score, grade, scoring_version, region }, null, 2))
        } catch {
            setResponse('We couldn’t load the score.  Try the request again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <>
            {params.has('city') && <p className='mt-4 text-slate-300'>City scores count stations inside the 2020 Census place boundary. The API also lists scores for ZIP areas that overlap the city. Traffic demand is estimated from population.</p>}
            <section className='mt-12 grid items-start gap-8 md:grid-cols-2'>
                <div className='min-w-0'>
                    <h2 className='text-2xl font-semibold'>Embed the widget</h2>
                    <p className='mt-2 text-slate-300'>Paste this HTML where you want the score to appear.  The code follows your location and size choices.</p>
                    <pre className={codeStyle}><code>{embed}</code></pre>
                    <button className={buttonStyle} onClick={copyEmbed}>Copy HTML</button>
                    <span className='ml-3 text-sm' role='status'>{copyMessage}</span>
                </div>
                <div ref={preview} {...attributes} aria-label='Live widget preview'>
                    Loading the widget…
                </div>
                <Script src={widgetScript} onReady={showWidget} onError={() => {
                    if (preview.current) preview.current.textContent = 'The widget couldn’t load.  Reload to try again.'
                }} />
            </section>
            <section className='mt-12 border-t border-slate-700 pt-8'>
                <h2 className='text-2xl font-semibold'>Get the score from the API</h2>
                <p className='mt-2 text-slate-300'>Run this command in a terminal to get the full response, or try it here to see the main fields.</p>
                <pre className={codeStyle}><code>{`curl "${site}${scorePath}"`}</code></pre>
                <button className={buttonStyle} disabled={loading} onClick={runExample}>
                    {loading ? 'Loading…' : 'Run example'}
                </button>
                <div aria-live='polite'>{response && <pre className={codeStyle}><code>{response}</code></pre>}</div>
            </section>
        </>
    )
}
