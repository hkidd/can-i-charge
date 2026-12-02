'use client'

import Script from 'next/script'
import { useRef } from 'react'

export const widgetScript = '/widget.js?v=2.2.0'

export default function WidgetPreview({ attributes }: { attributes: Record<string, string> }) {
    const preview = useRef<HTMLDivElement>(null)
    function showWidget() {
        const widget = (window as Window & {
            CanICharge?: { initWidget: (element: HTMLElement) => Promise<void> }
        }).CanICharge
        if (widget && preview.current) void widget.initWidget(preview.current)
    }
    return <>
        <div ref={preview} style={{ minWidth: 0, maxWidth: '100%' }} {...attributes} aria-label="Live widget preview">Loading the widget…</div>
        <Script src={widgetScript} onReady={showWidget} onError={() => {
            if (preview.current) preview.current.textContent = 'The widget couldn’t load. Reload to try again.'
        }}/>
    </>
}
