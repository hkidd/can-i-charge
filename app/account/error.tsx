'use client'

import { useEffect } from 'react'
import Header from '@/components/Header'

export default function AccountError({
    error,
    reset
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error('Account error:', error)
    }, [error])

    return (
        <div className="scrollable-page brand-page min-h-screen text-white">
            <Header currentPage="account" />
            <main className="mx-auto max-w-md px-5 pb-20 pt-32 text-center">
                <div className="p-8 rounded-2xl bg-white/[0.02] border border-white/10">
                    <h1 className="text-xl font-semibold text-white mb-2">
                        Something went wrong
                    </h1>
                    <p className="text-white/60 mb-6">
                        We couldn&apos;t load your account. Please try again.
                    </p>
                    <div className="flex gap-4 justify-center">
                        <button
                            onClick={reset}
                            className="px-4 py-2 rounded-lg bg-brand-accent text-brand-ink font-medium"
                        >
                            Try again
                        </button>
                        <a
                            href="/"
                            className="px-4 py-2 rounded-lg bg-white/10 text-white font-medium"
                        >
                            Go home
                        </a>
                    </div>
                </div>
            </main>
        </div>
    )
}
