import { ArrowUpRight, Heart, X } from 'lucide-react'

export default function MapSupport() {
    return <div className="map-support">
        <button type="button" className="map-tool" popoverTarget="map-support-options" aria-label="Support and referrals">
            <Heart size={17}/><span>Support</span>
        </button>
        <aside popover="auto" id="map-support-options" className="support-options" aria-label="Support and referrals">
            <header><h2>Support and referrals</h2><button type="button" popoverTarget="map-support-options" popoverTargetAction="hide" aria-label="Close support options"><X size={17}/></button></header>
            <a href="https://buymeacoffee.com/harrisonkidd" target="_blank" rel="noopener noreferrer">
                <span>Buy me a coffee<small>Help cover the cost of running the map.</small></span><ArrowUpRight size={16}/></a>
            <a href="https://rivian.com/configurations/list?reprCode=HARRISON19045910" target="_blank" rel="noopener noreferrer">
                <span>Rivian referral<small>View referral rewards on Rivian’s site.</small></span><ArrowUpRight size={16}/></a>
        </aside>
    </div>
}
