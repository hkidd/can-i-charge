// The frame is served on a separate publisher origin, but loads the normal embed from the app.
import { NextRequest } from 'next/server'
import { checkConfig, validFrameTicket } from '@/lib/publisher-checks'

export async function GET(request: NextRequest) {
    const { app, frame } = checkConfig()
    const params = request.nextUrl.searchParams
    const id = params.get('id') ?? ''
    const run = params.get('run') ?? ''
    if (request.nextUrl.origin !== frame || !/^[a-f0-9-]{36}$/i.test(run) ||
        !validFrameTicket(id, Number(params.get('expires')), params.get('ticket') ?? '')) return new Response(null, { status: 403 })
    const html = `<!doctype html><html lang="en"><title>Publisher widget check</title>
    <div id="card" data-publisher="${id}" data-state="CA" data-size="compact"></div>
    <script src="${app}/widget.js"></script><script>
    (async () => {
        const card = document.getElementById('card');
        let passed = false;
        try {
            for (const [state, name] of [['CA','California'], ['TX','Texas']]) {
                card.dataset.state = state;
                await window.CanICharge.initWidget(card);
                const face = card.querySelector('[data-score-face]');
                if (!face || !face.textContent.includes(name) || !face.textContent.includes('/ 100')) throw Error();
            }
            passed = true;
        } finally { parent.postMessage({ type: 'publisher-widget', run: '${run}', passed }, '${app}'); }
    })();
    </script></html>`
    return new Response(html, { headers: {
        'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': `default-src 'none'; script-src 'unsafe-inline' ${app}; style-src 'unsafe-inline'; connect-src ${app}; frame-ancestors ${app}; base-uri 'none'`
    } })
}
