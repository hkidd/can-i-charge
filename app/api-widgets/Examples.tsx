'use client'

import FormSelect from '@/components/FormSelect'
import WidgetPreview from '@/components/WidgetPreview'
import { useState } from 'react'

import { scoreExamples, type ScoreExample } from '@/lib/score-examples'

import { setupUrl, widgetAttributes } from '@/lib/widget-setup'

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
    const attributes = widgetAttributes(params, compact)
    const scorePath = '/api/ev-score?' + query
    const [response, setResponse] = useState('')
    const [loading, setLoading] = useState(false)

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
                    <p className="mt-2 text-stone-300">Add this score to your website for free. No card required.</p>
                    <p className="mt-2 text-stone-300">For property listings, choose “Every property listing” during setup. Each home supplies its own map coordinates.</p>
                    <a className={buttonStyle + ' inline-block'} href={setupUrl(params, compact)}>Embed this score</a>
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
