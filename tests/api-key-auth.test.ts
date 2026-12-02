import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mock = vi.hoisted(() => ({ access: vi.fn(), load: vi.fn() }))
vi.mock('@/lib/score-freshness', () => ({ lastStationPublication: async () => '2026-11-29T03:00:00Z' }))
vi.mock('@/lib/load-score', () => ({ loadScore: mock.load }))
vi.mock('@/lib/supabase-admin', () => ({ getSupabaseAdmin: () => ({
    rpc: (_name: string, args: unknown) => ({ abortSignal: () => mock.access(args) })
}) }))
vi.mock('@/lib/error-handling', () => ({ logError: vi.fn() }))
import { GET } from '@/app/api/ev-score/route'

function request(authorization?: string) {
    return new NextRequest('https://fixture.invalid/api/ev-score?state=CA', {
        headers: authorization ? { Authorization: authorization } : {}
    })
}
const auth = 'Bearer cic_live_' + 'a'.repeat(32)
beforeEach(() => {
    vi.resetAllMocks()
    mock.access.mockResolvedValue({ data: { status: 200, remaining: 12, limit: 20, reset: '2026-12-01' } })
    mock.load.mockResolvedValue({ score: 82 })
})
it.each([undefined, 'Bearer invalid'])('rejects absent or malformed keys before lookup', async key => {
    expect((await GET(request(key))).status).toBe(401)
    expect(mock.access).not.toHaveBeenCalled()
    expect(mock.load).not.toHaveBeenCalled()
})
it.each([401, 429])('honors publisher access status %i before scoring', async status => {
    mock.access.mockResolvedValue({ data: { status, reset: '2026-12-01' } })
    expect((await GET(request(auth))).status).toBe(status)
    expect(mock.load).not.toHaveBeenCalled()
})
it('charges a rated lookup only after it succeeds', async () => {
    const response = await GET(request(auth))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.station_data_updated_at).toBe('2026-11-29T03:00:00Z')
    expect(Date.parse(body.refresh_after) - Date.now()).toBeCloseTo(86400000, -3)
    expect(response.headers.get('X-RateLimit-Remaining')).toBe('12')
    expect(mock.access.mock.calls.map(([args]) => args.p_charge)).toEqual([false, true])
})
it('does not charge for unrated results or failed lookups', async () => {
    mock.load.mockResolvedValueOnce({ score: null }).mockRejectedValueOnce(new Error('offline'))
    expect((await GET(request(auth))).status).toBe(200)
    expect((await GET(request(auth))).status).toBe(503)
    expect(mock.access.mock.calls.every(([args]) => !args.p_charge)).toBe(true)
})
