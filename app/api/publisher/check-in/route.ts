import { createHash } from 'node:crypto'
import { checkUser, publisherAccount, recordCheck } from '@/lib/publisher-checks'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

export async function POST(request: Request) {
    const user = await checkUser(request, 'publisher')
    if (!user) return Response.json({ error: 'Use the designated test inbox.' }, { status: 403 })
    const body = await request.json().catch(() => null)
    if (typeof body?.check !== 'string' || body.check.length !== 36) return Response.json({ error: 'Open the requested test email.' }, { status: 400 })
    const digest = createHash('sha256').update(body.check).digest('hex')
    const { data, error } = await getSupabaseAdmin().from('publisher_check_results')
        .update({ status: 'Confirmed' }).eq('name','Email challenge').eq('status','Pending').eq('detail',digest)
        .gt('checked_at', new Date(Date.now() - 3600000).toISOString()).select('name').maybeSingle()
    if (error || !data) return Response.json({ error: 'Request and open a fresh email from Publisher checks.' }, { status: 409 })
    await publisherAccount(true)
    await recordCheck('Test publisher', 'Connected', 'Ordinary publisher key and widget origin registered.')
    await recordCheck('Email sign-in', 'Passed', 'Test publisher signed in through the requested email.')
    return Response.json({ message: 'Test publisher connected. Return to the admin browser.' })
}
