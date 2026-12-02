import { getSupabaseAdmin } from './supabase-admin'
import crypto from 'crypto'

// Generate a unique API key
export function generateApiKey(): string {
    const prefix = 'cic_live_'
    const randomBytes = crypto.randomBytes(24).toString('base64url')
    return `${prefix}${randomBytes}`
}

// Get API key by email
export async function getApiKeyByEmail(email: string): Promise<{
    success: boolean
    apiKey?: string
    status?: string
    error?: string
}> {
    try {
        const { data, error } = await getSupabaseAdmin()
            .from('api_keys')
            .select('api_key, status')
            .eq('email', email.toLowerCase())
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .single()

        if (error || !data) {
            return { success: false, error: 'No active API key found for this email' }
        }

        return { success: true, apiKey: data.api_key, status: data.status }
    } catch {
        return { success: false, error: 'Failed to retrieve API key' }
    }
}
