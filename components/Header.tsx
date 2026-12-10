'use client'

import { useRef } from 'react'
import { ArrowUpRight, Zap } from 'lucide-react'
import ServiceStatusBanner from './ServiceStatusBanner'

type Page = 'home' | 'map' | 'widget' | 'docs' | 'pricing' | 'support' | 'methodology' | 'launch' | 'account'
export default function Header({ currentPage }: { currentPage: Page }) {
    const menu = useRef<HTMLDetailsElement>(null)
    const home = currentPage === 'home'
    const links = home ? [
        { href: '#scoring', label: 'Scoring' }, { href: '#developers', label: 'Developers' }
    ] : [
        { href: '/methodology', label: 'How scores work' }, { href: '/api-widgets', label: 'API & widgets' }
    ]
    function renderLinks() {
        return links.map(({ href, label }) => <a key={href} href={href} onClick={() => menu.current?.removeAttribute('open')}
            aria-current={(currentPage === 'launch' && href === '/api-widgets') || (currentPage === 'methodology' && href === '/methodology') ? 'page' : undefined}>{label}</a>)
    }
    return <header className="site-header"><nav aria-label="Main navigation">
        <a className="site-brand" href={home ? '#top' : '/'}><Zap size={22} fill="currentColor"/>Can I Charge?</a>
        <div className="site-links">{renderLinks()}</div>
        <details ref={menu} className="site-menu" onKeyDown={event => {
            if (event.key === 'Escape') { menu.current?.removeAttribute('open'); menu.current?.querySelector('summary')?.focus() }
        }}><summary>{home ? 'Sections' : 'Menu'}</summary><div>{renderLinks()}</div></details>
        <a className="site-action" href={currentPage === 'map' ? '/' : '/explore'}>{currentPage === 'map' ? 'Find a score' : 'Explore map'} <ArrowUpRight size={15}/></a>
    </nav><ServiceStatusBanner/></header>
}
