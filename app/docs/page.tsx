import Header from '@/components/Header'

export default function DocsPage() {
    return <div className="scrollable-page brand-page min-h-screen text-white"><Header currentPage="launch"/>
        <main className="mx-auto max-w-3xl space-y-6 px-5 pb-20 pt-32">
            <h1 className="text-4xl font-semibold">EV readiness API</h1>
            <p>Request a score from your server and display it in your own app. Start with 100 scored lookups per month. <a className="underline" href="/publisher?use=api">Get a free key</a></p>
            <h2 className="text-2xl">Look up a place</h2>
            <pre className="overflow-x-auto rounded bg-brand-panel p-4"><code>{'curl -H "Authorization: Bearer $CIC_API_KEY" \\\n  "https://www.canicharge.com/api/ev-score?lat=30.2672&lng=-97.7431"'}</code></pre>
            <p>Use latitude and longitude for a map pin. You can also send a US street address in <code>address</code>, a five-digit <code>zip</code>, a <code>state</code>, or a <code>city</code> or <code>county</code> paired with its state.</p>
            <p>The response includes a regional readiness score from 0 to 100, the region used, and nearby station counts. A null score means the area is unrated. Nearby station counts for a map pin use the supplied coordinates.</p>
            <h2 className="text-2xl">Use a score across page views</h2>
            <p>For a property listing, fetch once when you import the home. Store the response with the listing and render that saved value for each visitor. Refresh in the background after <code>refresh_after</code> (24 hours), or immediately if the coordinates change.</p>
            <p><code>station_data_updated_at</code> is the last known station publication time, or null when unavailable. <code>scoring_version</code> identifies the scoring method. Refreshing can return the same data.</p>
            <a className="block underline" href="/examples/ev-readiness.mjs" download>Download the server-side JavaScript example</a>
            <pre className="overflow-x-auto rounded bg-brand-panel p-4"><code>{`import { getReadiness } from './ev-readiness.mjs'

const result = await getReadiness(
    home.latitude, home.longitude, home.savedScore, process.env.CIC_API_KEY
)
await saveScore(home.id, result)`}</code></pre>
            <p>Use your own storage for <code>saveScore</code>. If a refresh fails, keep the previous result for that location with its date. Keep API keys on your server.</p>
            <p>Each successful rated lookup uses one request. Displaying a saved result, failed lookups, and unrated results use none. HTTP 401 means the key is missing or invalid. For HTTP 429, wait until the time in the Retry-After header before retrying.</p>
        </main></div>
}
