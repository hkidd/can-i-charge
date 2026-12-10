import { CustomerPortal } from '@polar-sh/nextjs'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
    const accessToken = process.env.POLAR_ACCESS_TOKEN
    const environment = process.env.POLAR_ENVIRONMENT || 'production'
    const publicUrl = process.env.NEXT_PUBLIC_URL

    if (!accessToken?.trim() || !publicUrl || !['production', 'sandbox'].includes(environment)) {
        return NextResponse.json({ error: 'Portal service is not configured' }, { status: 503 })
    }

    // Get customer ID from auth token
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user?.email) {
        return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Get Polar customer ID from our database
    const { data: customerId, error: dbError } = await supabase
        .rpc('get_polar_customer_id', { p_email: user.email })

    if (dbError || !customerId) {
        return NextResponse.json({ error: 'No subscription found' }, { status: 404 })
    }

    // Use CustomerPortal to generate the redirect, then extract the URL
    const portal = CustomerPortal({
        accessToken,
        environment: environment as 'production' | 'sandbox',
        getCustomerId: async () => customerId,
        returnUrl: new URL('/account', publicUrl).toString()
    })

    try {
        const response = await portal(request)
        const location = response.headers.get('location')

        if (location) {
            return NextResponse.json({ url: location })
        }

        return NextResponse.json({ error: 'Failed to generate portal URL' }, { status: 500 })
    } catch (err) {
        console.error('Portal error:', err)
        return NextResponse.json({ error: 'Failed to create portal session' }, { status: 500 })
    }
}
