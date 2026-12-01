'use client'

import { useId, useState } from 'react'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import MapFilterDialog from './MapFilterDialog'
import type { ScoreFilters } from '@/lib/regional-score'

type Filters = Required<ScoreFilters>
type FilterOption = { key: keyof Filters; label: string; hint?: string }

const groups: { label: string; options: FilterOption[] }[] = [
    { label: 'Map display', options: [
        { key: 'opportunityMode', label: 'Opportunity Mode', hint: 'Show the projected 2030 gap.' },
        { key: 'usePortWeighting', label: 'Show Port Counts', hint: 'Count individual ports at each station.' }
    ] },
    { label: 'Charging speed', options: [
        { key: 'showDCFast', label: 'DC Fast' }, { key: 'showLevel2', label: 'Level 2' }, { key: 'showLevel1', label: 'Level 1' }
    ] },
    { label: 'Connectors', options: [
        { key: 'showTesla', label: 'Tesla/NACS' }, { key: 'showCCS', label: 'CCS/J1772' }
    ] }
]

export default function MapFilters({ filters, onFilterChange, isMobile = false, onClose }: {
    filters: Filters
    onFilterChange: (filters: Filters) => void
    isMobile?: boolean
    onClose?: () => void
}) {
    const [expanded, setExpanded] = useState(true)
    const id = useId()
    const content = <section className={'map-filter-panel' + (isMobile ? ' mobile-sheet' : '')}>
        {isMobile ? <header><h2 id={id}>Map filters</h2><button type="button" aria-label="Close map filters" onClick={onClose}><X size={19}/></button></header> :
            <button type="button" className="panel-heading" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
                <SlidersHorizontal size={16}/> Map filters <ChevronDown size={15}/>
            </button>}
        <div className="filter-groups" id={isMobile ? undefined : id} hidden={!isMobile && !expanded}>
            {groups.map(group => <details key={group.label} open>
                <summary>{group.label}<ChevronDown size={13}/></summary>
                {group.options.map(({ key, label, hint }) => <button type="button" className="filter-choice" key={key}
                    role="switch" aria-label={label} aria-checked={filters[key]} aria-describedby={hint ? id + key : undefined}
                    onClick={() => onFilterChange({ ...filters, [key]: !filters[key] })}>
                    <span>{label}{hint && <small id={id + key}>{hint}</small>}</span>
                    <i className="filter-switch" aria-hidden="true"/>
                </button>)}
            </details>)}
        </div>
    </section>
    return isMobile ? <MapFilterDialog titleId={id} onDismiss={() => onClose?.()}>{content}</MapFilterDialog> : content
}
