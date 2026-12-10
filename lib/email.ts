import { Resend } from 'resend'

let resend: Resend | undefined

function getResend(): Resend {
    if (resend) return resend
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey?.trim()) throw new Error('Email service is not configured')
    resend = new Resend(apiKey)
    return resend
}

const FROM_EMAIL = 'Can I Charge <noreply@canicharge.com>'

export async function sendApiKeyEmail(params: {
    to: string
    apiKey: string
    idempotencyKey?: string
}): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await getResend().emails.send({
            from: FROM_EMAIL,
            to: params.to,
            subject: 'Your Can I Charge API Key',
            html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #172320; margin: 0; padding: 40px 20px;">
    <div style="max-width: 480px; margin: 0 auto;">
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 32px;">
            <span style="color: #f6f5ef; font-size: 18px; font-weight: 600;">⚡ Can I Charge?</span>
        </div>

        <!-- Content -->
        <div style="background: #24332d; border-radius: 12px; padding: 32px; border: 1px solid #516159;">
            <h1 style="color: #f6f5ef; font-size: 24px; margin: 0 0 16px 0; font-weight: 600;">Welcome to Pro</h1>
            <p style="color: #c3cec5; font-size: 15px; line-height: 1.6; margin: 0 0 24px 0;">
                Here's your API key. Use it on your server to fetch EV scores.
            </p>

            <!-- API Key Box -->
            <div style="background: #172320; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #c3cec5; font-size: 11px; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.05em;">API Key</p>
                <code style="display: block; color: #ffca7f; font-size: 14px; word-break: break-all; font-family: ui-monospace, monospace;">${params.apiKey}</code>
            </div>

            <p style="color: #c3cec5; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
                Keep this key secret. For widgets, sign in to your <a href="https://canicharge.com/account" style="color: #ffca7f;">account</a> to get your widget ID.
            </p>

            <!-- CTA Button -->
            <a href="https://canicharge.com/docs" style="display: inline-block; background: #ffca7f; color: #172320; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">Read the Docs</a>
        </div>

        <!-- Footer -->
        <div style="text-align: center; margin-top: 24px;">
            <p style="color: #516159; font-size: 12px; margin: 0;">
                <a href="https://canicharge.com" style="color: #516159; text-decoration: none;">canicharge.com</a>
            </p>
        </div>
    </div>
</body>
</html>
            `,
        }, { idempotencyKey: params.idempotencyKey })

        if (error) {
            console.error('Error sending email:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (err) {
        console.error('Error sending email:', err)
        return { success: false, error: 'Failed to send email' }
    }
}

export async function sendApiKeyReminderEmail(params: {
    to: string
    apiKey: string
}): Promise<{ success: boolean; error?: string }> {
    try {
        const { error } = await getResend().emails.send({
            from: FROM_EMAIL,
            to: params.to,
            subject: 'Your Can I Charge API Key',
            html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #172320; margin: 0; padding: 40px 20px;">
    <div style="max-width: 480px; margin: 0 auto;">
        <!-- Header -->
        <div style="text-align: center; margin-bottom: 32px;">
            <span style="color: #f6f5ef; font-size: 18px; font-weight: 600;">⚡ Can I Charge?</span>
        </div>

        <!-- Content -->
        <div style="background: #24332d; border-radius: 12px; padding: 32px; border: 1px solid #516159;">
            <h1 style="color: #f6f5ef; font-size: 24px; margin: 0 0 16px 0; font-weight: 600;">Your API Key</h1>
            <p style="color: #c3cec5; font-size: 15px; line-height: 1.6; margin: 0 0 24px 0;">
                You requested a reminder of your API key.
            </p>

            <!-- API Key Box -->
            <div style="background: #172320; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #c3cec5; font-size: 11px; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.05em;">API Key</p>
                <code style="display: block; color: #ffca7f; font-size: 14px; word-break: break-all; font-family: ui-monospace, monospace;">${params.apiKey}</code>
            </div>

            <p style="color: #516159; font-size: 13px; margin: 0;">
                Didn't request this? You can safely ignore this email.
            </p>
        </div>

        <!-- Footer -->
        <div style="text-align: center; margin-top: 24px;">
            <p style="color: #516159; font-size: 12px; margin: 0;">
                <a href="https://canicharge.com" style="color: #516159; text-decoration: none;">canicharge.com</a>
            </p>
        </div>
    </div>
</body>
</html>
            `,
        })

        if (error) {
            console.error('Error sending email:', error)
            return { success: false, error: error.message }
        }

        return { success: true }
    } catch (err) {
        console.error('Error sending email:', err)
        return { success: false, error: 'Failed to send email' }
    }
}

export async function reportUsageThreshold(to: string, channel: string, allowance: number, reset: string) {
    try {
        const { error } = await getResend().emails.send({
            from: FROM_EMAIL, to, subject: 'Can I Charge usage has reached 80%',
            text: `You have used 80% of your ${allowance.toLocaleString('en-US')} monthly ${channel} requests. Your allowance resets on ${reset} UTC. No overage fees apply.`
        })
        if (error) console.error('Publisher usage notification could not be delivered')
    } catch {
        console.error('Publisher usage notification service unavailable')
    }
}
