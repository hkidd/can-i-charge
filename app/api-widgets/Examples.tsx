'use client'

import FormSelect from '@/components/FormSelect'
import WidgetPreview, { widgetScript } from '@/components/WidgetPreview'
import { useState } from 'react'

import { scoreExamples, type ScoreExample } from '@/lib/score-examples'

const site = 'https://www.canicharge.com'
const inputStyle = 'h-11 w-full min-w-0 rounded-md border border-slate-500 bg-brand-panel px-3 text-base text-white'
const codeStyle = 'mt-4 overflow-x-auto rounded-lg bg-brand-panel p-4 text-sm leading-6 text-slate-100'
const buttonStyle = 'mt-3 rounded-md border border-slate-500 px-4 py-2 text-sm hover:bg-slate-800'

export default function Examples() {
    const [example, setExample] = useState<ScoreExample>('west-virginia')
    const [compact, setCompact] = useState(false)

    return <>
        <div className="mt-8 grid max-w-sm gap-2 text-sm">
            <label htmlFor="example-location">Example location</label>
            <FormSelect id="example-location" className={inputStyle} value={example}
                onChange={event => setExample(event.target.value as ScoreExample)}>
                {Object.entries(scoreExamples).map(([key, place]) =>
                    <option key={key} value={key}>{place.label}</option>)}
            </FormSelect>
        </div>
        <label className='mt-4 inline-flex items-center gap-2 text-sm text-stone-300'>
            <input type='checkbox' checked={compact} onChange={event => setCompact(event.target.checked)} />
            Compact widget
        </label>
        <LocationExample key={example + compact} example={example} compact={compact} />
    </>
}

function LocationExample({ example, compact }: { example: ScoreExample; compact: boolean }) {
    const query = scoreExamples[example].query
    const params = new URLSearchParams(query)
    const attributes: Record<string, string> = { 'data-size': compact ? 'compact' : 'standard' }
    if (!compact) attributes['data-show-breakdown'] = 'true'
    for (const [key, value] of params) attributes['data-' + key] = value
    const htmlAttributes = Object.entries(attributes).map(([key, value]) => {
        const escaped = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
        return key + '="' + escaped + '"'
    }).join(' ')
    const embed = `<div style="max-width:100%;width:${compact ? 270 : 320}px;height:${compact ? 150 : 310}px" data-canicharge data-publisher="YOUR_WIDGET_ID" ${htmlAttributes}></div>\n<script defer src="${site}${widgetScript}"></script>`
    const scorePath = '/api/ev-score?' + query
    const [copyMessage, setCopyMessage] = useState('')
    const [response, setResponse] = useState('')
    const [loading, setLoading] = useState(false)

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
            const result = await fetch('/api/score-examples/' + example)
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
            {params.has('city') && <p className='mt-4 text-stone-300'>City scores count stations inside the 2020 Census place boundary. The API also lists scores for ZIP areas that overlap the city. Traffic demand is estimated from population.</p>}
            <section className='mt-12 grid items-start gap-8 md:grid-cols-2'>
                <div className='min-w-0'>
                    <h2 className='text-2xl font-semibold'>Embed the widget</h2>
                    <p className='mt-2 text-stone-300'>Replace YOUR_WIDGET_ID with the ID for your registered site.  The {compact ? 'compact card is 270 × 150' : 'expanded card is 320 × 310'} pixels and fits narrower columns.</p>
                    <pre className={codeStyle}><code>{embed}</code></pre>
                    <button className={buttonStyle} onClick={copyEmbed}>Copy HTML</button>
                    <span className='ml-3 text-sm' role='status'>{copyMessage}</span>
                </div>
                <WidgetPreview attributes={{ ...attributes, 'data-example': example }}/>
            </section>
            <section className='mt-12 border-t border-stone-600 pt-8'>
                <h2 className='text-2xl font-semibold'>Get the score from the API</h2>
                <p className='mt-2 text-stone-300'>Use your secret API key on your server. Try the saved example below without a key.</p>
                <pre className={codeStyle}><code>{`curl -H "Authorization: Bearer $CIC_API_KEY" "${site}${scorePath}"`}</code></pre>
                <button className={buttonStyle} disabled={loading} onClick={runExample}>
                    {loading ? 'Loading…' : 'Run example'}
                </button>
                <div aria-live='polite'>{response && <pre className={codeStyle}><code>{response}</code></pre>}</div>
            </section>
        </>
    )
}
