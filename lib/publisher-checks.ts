import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { getReadiness } from '../public/examples/ev-readiness.mjs'
import { getSupabaseAdmin } from './supabase-admin'

export function checkConfig() {
    const admin = process.env.PUBLISHER_CHECK_ADMIN_EMAIL?.trim().toLowerCase()
    const publisher = process.env.PUBLISHER_CHECK_EMAIL?.trim().toLowerCase()
    if (!admin || !publisher || admin === publisher) throw new Error('Configure two distinct check accounts.')
    const app = new URL(process.env.NEXT_PUBLIC_URL!).origin
    const frame = new URL(process.env.PUBLISHER_CHECK_WIDGET_ORIGIN!).origin
    if (frame === app || !frame.startsWith('https://')) throw new Error('Configure a separate HTTPS widget origin.')
    return { admin, publisher, app, frame }
}

export async function checkUser(request: Request, role: 'admin' | 'publisher') {
    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]
    if (!token) return null
    const { data, error } = await getSupabaseAdmin().auth.getUser(token)
    const user = data.user
    return !error && user?.email_confirmed_at && user.email?.toLowerCase() === checkConfig()[role] ? user : null
}

function sign(value: string) {
    return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!).update('publisher-check/v1/' + value).digest('base64url')
}
export function checkKey() {
    return 'cic_live_' + sign('api/' + checkConfig().publisher).slice(0, 32)
}

export function frameTicket(id: string, expires: number) {
    return sign(['frame', checkConfig().app, checkConfig().frame, id, expires].join('/'))
}

export function validFrameTicket(id: string, expires: number, token: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isSafeInteger(expires) || expires < Date.now() || expires > Date.now() + 120000) return false
    const expected = Buffer.from(frameTicket(id, expires))
    const supplied = Buffer.from(token)
    return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

export async function publisherAccount(connect = false) {
    const { publisher, frame } = checkConfig()
    const { data, error } = await getSupabaseAdmin().rpc('manage_publisher', {
        p_email: publisher, p_origins: null, p_new_key: connect ? checkKey() : null, p_add_origin: connect ? frame : null
    })
    if (error || !data?.widgetId || data.sitesFull) throw new Error('Could not read the test account. Check its migration and registered sites.')
    return data as { widgetId: string; usage: { api?: number; widget?: number } }
}

export async function recordCheck(name: string, status: string, detail: string, at = new Date().toISOString()) {
    const { error } = await getSupabaseAdmin().from('publisher_check_results').upsert({ name, status, detail, checked_at: at })
    if (error) throw new Error('Could not save the check result.')
}

export async function runApiCheck() {
    const { app } = checkConfig()
    const before = await publisherAccount()
    const response = await fetch(app + '/api/ev-score?state=CA', {
        headers: { Authorization: 'Bearer ' + checkKey() }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000)
    })
    if (!response.ok) throw new Error('Score API returned HTTP ' + response.status + '.')
    const score = await response.json()
    if (!Number.isFinite(score.score) || score.score < 0 || score.score > 100 || score.region?.type !== 'state' ||
        !/California/i.test(score.location) || !Number.isFinite(Date.parse(score.station_data_updated_at)) ||
        !(Date.parse(score.refresh_after) > Date.now())) throw new Error('California score or freshness data is missing.')
    if (!Number.isFinite(score.coordinates?.lat) || !Number.isFinite(score.coordinates?.lng)) throw new Error('Score coordinates are missing.')
    const firstRead = await publisherAccount()
    const saved = await getReadiness(score.coordinates.lat, score.coordinates.lng, score, checkKey())
    if (saved !== score) throw new Error('The saved result was not reused.')
    const after = await publisherAccount()
    if (firstRead.usage.api !== (before.usage.api ?? 0) + 1 || after.usage.api !== firstRead.usage.api) throw new Error('Expected one additional scored API lookup.')
    return 'California scored ' + saved.score + '/100. One lookup counted; reusing the saved score used none. Station data published ' + saved.station_data_updated_at + '.'
}

export async function checkResults() {
    const db = getSupabaseAdmin()
    const { data, error } = await db.from('publisher_check_results').select('name,status,detail,checked_at').neq('name', 'Email challenge').neq('name','Widget run').order('name')
    if (error) throw new Error('Check history is unavailable. Verify the database migration.')
    const { data: billing, error: billingError } = await db.rpc('publisher_check_billing', { p_email: checkConfig().publisher })
    return { results: data, billing: billingError ? 'Billing history unavailable' : billing?.[0]
        ? (billing[0].active ? 'Active' : 'Inactive') + ' as of ' + billing[0].updated_at : 'No subscription event for the test publisher',
        billingEnvironment: process.env.POLAR_ENVIRONMENT || 'production',
        sandboxReady: Boolean(process.env.CHECK_POLAR_SANDBOX_TOKEN && process.env.CHECK_POLAR_SANDBOX_PRODUCT && process.env.CHECK_POLAR_SANDBOX_WEBHOOK_SECRET) }
}
