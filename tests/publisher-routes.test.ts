import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const fake = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn(), cachedScore: vi.fn() }))
vi.mock('@/lib/supabase-admin', () => ({ getSupabaseAdmin: () => ({
    auth: { getUser: fake.getUser },
    rpc: (name: string, args: unknown) => ({ abortSignal: () => fake.rpc(name, args) })
}) }))
vi.mock('@/lib/cached-score', () => ({ cachedScore: fake.cachedScore }))
import { POST as account } from '@/app/api/publisher/route'
import { GET as widget } from '@/app/api/widget-score/route'

const publisher = '9d8177ab-e0d7-4fe7-8eda-2508e9245b8c'
beforeEach(() => { vi.resetAllMocks() })

it('checks the exact publisher origin before loading or charging a widget', async () => {
    fake.rpc.mockResolvedValue({ data: { status: 401 } })
    const response = await widget(new NextRequest('https://api.example/api/widget-score?state=CA&publisher=' + publisher, {
        headers: { origin: 'https://other.example' }
    }))
    expect(response.status).toBe(401)
    expect(fake.rpc).toHaveBeenCalledExactlyOnceWith('publisher_access', {
        p_channel: 'widget', p_credential: publisher, p_origin: 'https://other.example', p_charge: false
    })
    expect(fake.cachedScore).not.toHaveBeenCalled()
})

it('keeps publisher identity out of the shared score cache', async () => {
    fake.rpc.mockResolvedValue({ data: { status: 200, limit: 10, remaining: 9, reset: '2026-12-01' } })
    fake.cachedScore.mockResolvedValue({ score: 80, region: { type: 'city' }, chargers: { within_5_miles: 2 } })
    const response = await widget(new NextRequest('https://api.example/api/widget-score?state=TX&city=Austin&publisher=' + publisher, {
        headers: { origin: 'https://owner.example' }
    }))
    expect(fake.cachedScore).toHaveBeenCalledExactlyOnceWith('city=Austin&state=TX')
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(response.status).toBe(200)
    expect(fake.rpc.mock.calls.map(([, args]) => args.p_charge)).toEqual([false, true])
})

it('manages only the verified session owner’s account', async () => {
    const request = () => new Request('https://fixture.invalid/api/publisher', { method: 'POST',
        headers: { authorization: 'Bearer session' }, body: JSON.stringify({ action: 'view', email: 'other@example.org' }) })
    fake.getUser.mockResolvedValueOnce({ data: { user: null }, error: {} })
    expect((await account(request())).status).toBe(401)
    expect(fake.rpc).not.toHaveBeenCalled()
    fake.getUser.mockResolvedValueOnce({ data: { user: { email: 'owner@example.org', email_confirmed_at: '2026-11-30' } } })
    fake.rpc.mockResolvedValueOnce({ data: {} })
    expect((await account(request())).status).toBe(200)
    expect(fake.rpc).toHaveBeenCalledExactlyOnceWith('manage_publisher', {
        p_email: 'owner@example.org', p_origins: null, p_new_key: null, p_add_origin: null
    })
})
