import { createHash, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { checkConfig, checkUser, checkResults, recordCheck, runApiCheck, publisherAccount, frameTicket } from '@/lib/publisher-checks'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

export async function POST(request: Request) {
    try {
        if (!await checkUser(request, 'admin')) return Response.json({ error: 'Admin sign-in required.' }, { status: 403 })
        const { action, passed, run } = await request.json()
        const { app, publisher, frame } = checkConfig()
        if (action === 'email') {
            const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
                { auth: { persistSession: false, autoRefreshToken: false } })
            const nonce = randomUUID()
            await recordCheck('Email challenge', 'Pending', createHash('sha256').update(nonce).digest('hex'))
            const { error } = await auth.auth.signInWithOtp({ email: publisher, options: { emailRedirectTo: app + '/publisher/check-in?check=' + nonce } })
            if (error) throw new Error('The email provider declined the request. Check delivery settings or try again later.')
            await recordCheck('Email sign-in', 'Waiting', 'Open the link in the test inbox in a separate browser profile.')
        } else if (action === 'run') {
            const db = getSupabaseAdmin()
            const { data: connected, error } = await db.from('publisher_check_results').select('status').eq('name','Test publisher').maybeSingle()
            if (error || connected?.status !== 'Connected') throw new Error('Complete the test email sign-in first.')
            try { await recordCheck('Score API', 'Passed', await runApiCheck()) }
            catch (e) { await recordCheck('Score API', 'Failed', e instanceof Error ? e.message : 'Score API unavailable.') }
            const owner = await publisherAccount()
            const id = randomUUID()
            const expires = Date.now() + 120000
            const params = new URLSearchParams({ id: owner.widgetId, expires: String(expires), ticket: frameTicket(owner.widgetId, expires), run: id })
            await recordCheck('Widget run', 'Waiting', id + '/' + (owner.usage.widget ?? 0))
            await recordCheck('External widget', 'Waiting', 'Waiting for California and Texas to render on the publisher origin.')
            return Response.json({ ...await checkResults(), frame: frame + '/api/publisher-check-frame?' + params, run: id })
        } else if (action === 'widget') {
            const { data } = await getSupabaseAdmin().from('publisher_check_results').select('detail,checked_at').eq('name','Widget run').single()
            const [id, count] = (data?.detail ?? '').split('/')
            if (!data || !id || run !== id) return Response.json({ error: 'A newer widget check is running.' }, { status: 409 })
            const owner = await publisherAccount()
            const ok = passed === true && Date.now() - Date.parse(data.checked_at) < 150000 && owner.usage.widget === Number(count) + 2
            await recordCheck('External widget', ok ? 'Passed' : 'Failed', ok ? 'California and Texas rendered on the registered site. Two loads counted.' : 'Could not confirm both rendered scores and two loads. Check the widget host and quota.')
        } else if (action !== 'view') return Response.json({ error: 'Unknown check.' }, { status: 400 })
        return Response.json(await checkResults())
    } catch (e) { return Response.json({ error: e instanceof Error ? e.message : 'Check unavailable.' }, { status: 503 }) }
}
