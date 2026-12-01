import { z } from 'zod'
import { generateApiKey } from '@/lib/api-keys'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

const originSchema = z.url({ protocol: /^https$/ }).refine(value => new URL(value).origin === value,
    'Use the exact HTTPS origin, such as https://example.com')
const actionSchema = z.discriminatedUnion('action', [
    z.object({ action: z.literal('view') }),
    z.object({ action: z.literal('register'), origin: originSchema }),
    z.object({ action: z.literal('sites'), origins: z.array(originSchema).max(20) }),
    z.object({ action: z.literal('rotate') })
])

export async function POST(request: Request) {
    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]
    if (!token) return Response.json({ error: 'Sign in to manage your account' }, { status: 401 })
    const db = getSupabaseAdmin()
    const { data: { user }, error: authError } = await db.auth.getUser(token)
    if (authError || !user?.email || !user.email_confirmed_at)
        return Response.json({ error: 'Verify your email and sign in again' }, { status: 401 })
    const parsed = actionSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Enter up to 20 exact HTTPS site origins' }, { status: 400 })
    const action = parsed.data
    const key = action.action === 'rotate' ? generateApiKey() : null
    const { data, error } = await db.rpc('manage_publisher', {
        p_email: user.email, p_origins: action.action === 'sites' ? [...new Set(action.origins)] : null, p_new_key: key,
        p_add_origin: action.action === 'register' ? action.origin : null
    }).abortSignal(AbortSignal.timeout(5000))
    if (error) return Response.json({ error: 'Account service unavailable' }, { status: 503 })
    if (data?.sitesFull) return Response.json({ error: 'Remove an unused site before adding another.' }, { status: 409 })
    if (!data) return Response.json({ error: 'There is no active publisher plan for this email' }, { status: 403 })
    return Response.json({ ...data, key }, { headers: { 'Cache-Control': 'private, no-store' } })
}
