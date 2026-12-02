import WidgetPreview, { widgetScript } from '@/components/WidgetPreview'
import { useState } from 'react'
import { ArrowUpRight, Copy, Check } from 'lucide-react'

const snippets = {
    Widget: `<div data-canicharge data-publisher="YOUR_WIDGET_ID"\n  data-state="CA"\n  data-size="compact">\n</div>\n<script defer\n  src="https://www.canicharge.com${widgetScript}">\n</script>`,
    API: 'curl -H "Authorization: Bearer $CIC_API_KEY" "https://www.canicharge.com/api/ev-score?state=CA"'
}

export default function PublisherExample() {
    const [mode, setMode] = useState<keyof typeof snippets>('Widget')
    const [notice, setNotice] = useState('')
    async function copy() {
        try {
            await navigator.clipboard.writeText(snippets[mode])
            setNotice('Copied')
        } catch {
            setNotice('Select the code to copy it.')
        }
    }
    return <section className="publisher" id="developers" aria-labelledby="publisher-title">
        <div className="shell publisher-content">
            <header className="publisher-heading">
                <div>
                    <h2 id="publisher-title">A charging score for your site.</h2>
                    <p>Embed a local score on your website or get the same data through the API.</p>
                </div>
                <a className="action-link" href="/api-widgets">Explore the examples <ArrowUpRight size={17}/></a>
            </header>
            <div className="publisher-demo">
                <div className="publisher-preview">
                    <WidgetPreview attributes={{ 'data-example': 'california', 'data-state': 'CA', 'data-size': 'compact' }}/>
                </div>
                <div className="code-console">
                    <div className="console-top">
                        <div className="switch-group" role="group" aria-label="Code example">
                            {(['Widget', 'API'] as const).map(item =>
                                <button type="button" key={item} aria-pressed={mode === item} onClick={() => {
                                    setMode(item)
                                    setNotice('')
                                }}>{item === 'Widget' ? 'Embed HTML' : 'API request'}</button>)}
                        </div>
                        {mode === 'Widget' ? <a className="copy-code" href="/publisher?state=CA&amp;size=compact">Get embed code</a> : <button className="copy-code" onClick={copy} type="button" aria-label="Copy code">
                            {notice === 'Copied' ? <Check size={15}/> : <Copy size={15}/>} Copy
                        </button>}
                    </div>
                    <div className="snippet-stack">
                        {Object.entries(snippets).map(([name, snippet]) => (
                            <pre key={name} aria-hidden={name !== mode}><code>{snippet}</code></pre>
                        ))}
                    </div>
                    <span className="copy-status" role="status">{notice}</span>
                </div>
            </div>
        </div>
    </section>
}
