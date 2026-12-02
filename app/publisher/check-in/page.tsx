'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function CheckIn() {
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    async function confirm() {
        setBusy(true)
        try {
            const { data } = await supabase.auth.getSession()
            const res = await fetch('/api/publisher/check-in', { method: 'POST', body: JSON.stringify({check: new URLSearchParams(location.search).get('check')}), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token ?? '') } })
            const body = await res.json()
            setMessage(body.message ?? body.error)
        } catch { setMessage('Could not confirm the test email.') }
        finally { setBusy(false) }
    }
    return <main className="brand-page min-h-screen space-y-4 p-10 text-white"><h1 className="text-2xl">Test publisher sign-in</h1>
        <p>Connect this test account to the private publisher checks.</p>
        <button disabled={busy} onClick={confirm} className="rounded border px-4 py-2">Confirm test sign-in</button>
        <p role="status">{message}</p></main>
}
