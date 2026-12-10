'use client'

import { useEffect } from 'react'

export default function GlobalError({
    error,
    reset
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error('Global error:', error)
    }, [error])

    return (
        <html lang="en">
            <body style={{
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                backgroundColor: '#172320',
                color: '#f6f5ef',
                margin: 0,
                padding: '40px 20px',
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                <div style={{
                    maxWidth: '400px',
                    textAlign: 'center',
                    padding: '32px',
                    background: '#24332d',
                    borderRadius: '12px',
                    border: '1px solid #516159'
                }}>
                    <h1 style={{ fontSize: '24px', margin: '0 0 16px 0' }}>
                        Something went wrong
                    </h1>
                    <p style={{ color: '#c3cec5', margin: '0 0 24px 0' }}>
                        An unexpected error occurred. Please try again.
                    </p>
                    <button
                        onClick={reset}
                        style={{
                            background: '#ffca7f',
                            color: '#172320',
                            border: 'none',
                            padding: '12px 24px',
                            borderRadius: '8px',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        Try again
                    </button>
                </div>
            </body>
        </html>
    )
}
