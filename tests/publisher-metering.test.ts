import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

const db = new PGlite()
async function migration(name: string) {
    await db.exec(readFileSync(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8'))
}
beforeAll(async () => {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
        create table public.api_keys(api_key text primary key, email text, status text, polar_customer_id text,
            polar_subscription_id text, created_at timestamptz default now(), requests_today int, last_request_date date);`)
    await migration('20261124222817_subscription_access.sql')
    await migration('20261130195023_publisher_metering.sql')
    await migration('20261202144643_publisher_check_results.sql')
})
afterAll(() => db.close())
beforeEach(async () => {
    await db.exec(`reset role;
        truncate publisher_usage, publisher_accounts, score_request_windows, subscription_access, api_keys;
        update publisher_plans set api_limit=2, widget_limit=3 where name='pilot';
        select apply_subscription_access('sub', now(), true, 'owner@example.com', 'customer', 'key');
        set role service_role;`)
})
async function call<T>(sql: string, args: unknown[] = []) {
    return (await db.query<{ result: T }>('select ' + sql + ' as result', args)).rows[0].result
}
function access(channel: string, key: string, origin: string | null, charge: boolean) {
    return call<{ status: number; remaining: number }>('publisher_access($1,$2,$3,$4)', [channel, key, origin, charge])
}
function manage(origins: string[] | null, key: string | null = null) {
    return call<{ widgetId: string; usage: { api?: number; widget?: number } }>(
        'manage_publisher($1,$2,$3)', ['owner@example.com', origins, key])
}
it('enforces separate account caps and preserves usage across key rotation', async () => {
    const account = await manage(['https://publisher.example'])
    expect((await access('widget', account.widgetId, 'https://other.example', false)).status).toBe(401)
    expect((await access('widget', account.widgetId, 'https://publisher.example', true)).remaining).toBe(2)
    const attempts = await Promise.all([1,2,3,4].map(() => access('api', 'key', null, true)))
    expect(attempts.filter(r => r.status === 200)).toHaveLength(2)
    expect((await manage(null, 'replacement')).usage).toEqual({ api: 2, widget: 1 })
    expect((await access('api', 'replacement', null, false)).status).toBe(429)
    expect((await access('api', 'key', null, false)).status).toBe(401)
})
it('applies the free allowance on cancellation and blocks public RPC access', async () => {
    const { widgetId } = await manage(['https://publisher.example'])
    await db.exec("select apply_subscription_access('sub', now(), false, 'owner@example.com','customer','unused')")
    expect((await access('widget', widgetId, 'https://publisher.example', false)).status).toBe(200)
    await db.exec('set role anon')
    await expect(manage(null)).rejects.toThrow('permission denied')
    await expect(access('api','key',null,true)).rejects.toThrow('permission denied')
})
it('checks burst limits separately from billable usage', async () => {
    expect(await call('allow_score_burst($1,1)', ['map:1'])).toBe(true)
    expect(await call('allow_score_burst($1,1)', ['map:1'])).toBe(false)
    await access('api','key',null,false)
    expect((await manage(null)).usage).toEqual({})
})

it('sends one threshold notification and starts a new monthly allowance', async () => {
    await manage(null)
    await db.exec("reset role; update publisher_plans set api_limit = 5; set role service_role")
    const charges = []
    for (let i = 0; i < 5; i++) {
        charges.push(await call<{ notify: string | null }>("publisher_access('api','key',null,true)"))
    }
    expect(charges.map(r => r.notify)).toEqual([null, null, null, 'owner@example.com', null])
    await db.exec("reset role; update publisher_usage set month = month - interval '1 month'; set role service_role")
    expect((await access('api','key',null,true)).remaining).toBe(4)
})

it('registers the same free site twice and stops charging at the monthly limit', async () => {
    await db.exec("reset role; update publisher_plans set widget_limit=1 where name='free'; set role service_role")
    const register = () => call<{widgetId: string; origins: string[]}>(
        'manage_publisher($1,null,null,$2)', ['free@example.com', 'https://free.example'])
    const first = await register()
    expect(await register()).toMatchObject({widgetId: first.widgetId, origins: ['https://free.example']})
    expect((await access('widget', first.widgetId, first.origins[0], true)).status).toBe(200)
    expect((await access('widget', first.widgetId, first.origins[0], true)).status).toBe(429)
})

it('caps developer keys across rotation and gives a new monthly allowance', async () => {
    await db.exec("reset role; update publisher_plans set api_limit=1 where name='free'; set role service_role")
    await call("manage_publisher('dev@example.com',null,'first')")
    expect((await access('api','first',null,true)).remaining).toBe(0)
    await call("manage_publisher('dev@example.com',null,'second')")
    expect((await access('api','first',null,false)).status).toBe(401)
    expect((await access('api','second',null,true)).status).toBe(429)
    await db.exec("reset role; update publisher_usage set month=month-interval '1 month'; set role service_role")
    expect((await access('api','second',null,true)).status).toBe(200)
})

it('restricts check history and the billing summary to the server', async () => {
    expect((await db.query("select active from publisher_check_billing('owner@example.com')")).rows[0]).toEqual({active:true})
    await db.exec("set role authenticated")
    await expect(db.query("select * from publisher_check_results")).rejects.toThrow('permission denied')
    await expect(db.query("select * from publisher_check_billing('owner@example.com')")).rejects.toThrow('permission denied')
})
