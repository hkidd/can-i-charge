import { escapeHtml } from './html'

const locationKeys = ['state', 'city', 'county', 'zip', 'lat', 'lng'] as const

export function widgetLocation(params: URLSearchParams) {
    const location = new URLSearchParams()
    for (const key of locationKeys) {
        const value = params.get(key)?.trim()
        if (value && value.length <= 200) location.set(key, value)
    }
    return location
}

export function setupUrl(location: URLSearchParams, compact = false, site = '') {
    const params = widgetLocation(location)
    if (compact) params.set('size', 'compact')
    if (site) params.set('site', site)
    return '/publisher?' + params.toString()
}

export function siteOrigin(input: string) {
    const text = input.trim()
    const candidate = text.includes('://') ? text : 'https://' + text
    if (!URL.canParse(candidate)) throw new Error('Enter your website, such as example.com.')
    const url = new URL(candidate)
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.'))
        throw new Error('Enter your website, such as example.com.')
    return url.origin
}

export function widgetAttributes(location: URLSearchParams, compact: boolean) {
    const attrs: Record<string, string> = { 'data-size': compact ? 'compact' : 'standard' }
    if (!compact) attrs['data-show-breakdown'] = 'true'
    for (const [key, value] of widgetLocation(location)) attrs['data-' + key] = value
    return attrs
}

export function embedCode(id: string, location: URLSearchParams, compact: boolean, theme: string = 'dark') {
    const attrs = { 'data-publisher': id, 'data-theme': theme === 'light' ? 'light' : 'dark', ...widgetAttributes(location, compact) }
    const html = Object.entries(attrs).map(([k, v]) => `${k}="${escapeHtml(v)}"`).join(' ')
    const size = compact ? [270, 150] : [320, 310]
    return `<div style="max-width:100%;width:${size[0]}px;height:${size[1]}px" data-canicharge ${html}></div>\n<script defer src="https://www.canicharge.com/widget.js"></script>`
}
