'use client'

import { useState, useCallback } from 'react'

interface CopyButtonProps {
    value: string
    label?: string
}

export function CopyButton({ value, label = 'Copy' }: CopyButtonProps) {
    const [copied, setCopied] = useState(false)

    const handleCopy = useCallback(async () => {
        await navigator.clipboard.writeText(value)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }, [value])

    return (
        <button
            onClick={handleCopy}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors"
        >
            {copied ? 'Copied!' : label}
        </button>
    )
}
