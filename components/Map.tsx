'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import AddressSearch, { type CityOutline } from './AddressSearch'
import MapSupport from './MapSupport'
import { SlidersHorizontal } from 'lucide-react'
import {
    cancelMapLoads, regionKey, type LoadedRegions, type RegionLevel,
    loadStatePolygons,
    loadCountyPolygons,
    loadZipPolygons,
    loadChargerPoints
} from '@/lib/map-data-loader'
import { readinessBands } from '@/lib/readiness-palette'
import MapFilters from './MapFilters'
import SelectedRegionCard, { type SelectedRegion } from './SelectedRegionCard'
import { ToastContainer, useToast } from './Toast'
import { US_STATES } from '@/lib/us-states'
import { DEFAULT_SCORE_FILTERS } from '@/lib/regional-score'

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || ''

export default function Map({ opportunityMode = false }: { opportunityMode?: boolean }) {
    const mapContainer = useRef<HTMLDivElement>(null)
    const map = useRef<mapboxgl.Map | null>(null)
    const [loading, setLoading] = useState(true)
    const [selection, setSelection] = useState<SelectedRegion | null>(null)
    const [geography, setGeography] = useState<RegionLevel | null>(null)
    const [hoverPreview, setHoverPreview] = useState('')
    const regions = useRef<LoadedRegions | null>(null)

    const clearSelection = useCallback(() => {
        setSelection(null)
        const current = map.current
        if (current?.getLayer('pinned-line')) current.removeLayer('pinned-line')
        if (current?.getSource('pinned-region')) current.removeSource('pinned-region')
    }, [])
    const [chargerFilters, setChargerFilters] = useState({ ...DEFAULT_SCORE_FILTERS, opportunityMode })
    const chargerFiltersRef = useRef(chargerFilters)
    const [showMobileFilters, setShowMobileFilters] = useState(false)
    const { messages, showError, dismissToast } = useToast()

    useEffect(() => {
        chargerFiltersRef.current = chargerFilters
    }, [chargerFilters])

    const initialStateKey = useRef<string | null>(null)
    const pinRegion = useCallback((key: string) => {
        const current = map.current
        if (!current) return
        const loaded = regions.current
        if (!loaded) return
        const feature = loaded.features.find(item => item.properties?.region_key === key)
        const props = feature?.properties
        if (!feature || !props) return
        const row = loaded.rows.find(item => regionKey(item) === key)
        const name = props.zip_code || props.county_name || props.state_name
        setSelection({ key, name: props.state ? name + ', ' + props.state : name, level: loaded.level, row })
        setHoverPreview('')
        const outline = current.getSource<mapboxgl.GeoJSONSource>('pinned-region')
        if (outline) outline.setData(feature)
        else {
            current.addSource('pinned-region', { type: 'geojson', data: feature })
            current.addLayer({ id: 'pinned-line', type: 'line', source: 'pinned-region',
                paint: { 'line-color': '#ffca7f', 'line-width': 3 } })
        }
    }, [])

    const loadGeneration = useRef(0)
    const loadMapData = useCallback(async () => {
        if (!map.current) return
        const generation = ++loadGeneration.current

        try {
            const zoom = map.current.getZoom()
            const load = zoom <= 4.5 ? loadStatePolygons : zoom <= 8 ? loadCountyPolygons : loadZipPolygons
            const loaded = await load(map.current, chargerFiltersRef.current, error => console.error(error))
            if (generation !== loadGeneration.current || !map.current) return
            if (loaded) {
                regions.current = loaded
                if (initialStateKey.current && loaded.level === 'State') {
                    pinRegion(initialStateKey.current)
                    initialStateKey.current = null
                }
                setGeography(loaded.features.length ? loaded.level : null)
                setHoverPreview('')
                setSelection(previous => {
                    if (!previous || previous.level !== loaded.level) return previous
                    const row = loaded.rows.find(region => regionKey(region) === previous.key)
                    return row ? { ...previous, row } : previous
                })
            }
            if (zoom >= 13) {
                await loadChargerPoints(map.current, chargerFiltersRef.current)
            } else {
                // Remove charger points when zoomed out below level 13
                if (map.current.getLayer('charger-points')) {
                    map.current.removeLayer('charger-points')
                }
                if (map.current.getSource('charger-points')) {
                    map.current.removeSource('charger-points')
                }
            }

            if (generation !== loadGeneration.current || !map.current) return
            if (map.current.getLayer('pinned-line')) map.current.moveLayer('pinned-line')
            if (map.current.getLayer('selected-city-line')) map.current.moveLayer('selected-city-line')
            setLoading(false)
        } catch (error) {
            console.error('Failed to load map data:', error)
            setLoading(false)
        }
    }, [pinRegion])

    // Initialize map
    useEffect(() => {
        if (map.current) return
        let moveTimer: ReturnType<typeof setTimeout> | undefined

        try {
            const query = new URLSearchParams(window.location.search)
            const state = query.get('view') === 'state' ? US_STATES.find(item => item.code === query.get('state')) : null
            initialStateKey.current = state ? regionKey({ state_name: state.name }) : null
            const lat = Number(query.get('lat'))
            const lng = Number(query.get('lng'))
            const hasLocation = !!query.get('lat') && !!query.get('lng') && Math.abs(lat) <= 85 && Math.abs(lng) <= 180
            map.current = new mapboxgl.Map({
                container: mapContainer.current!,
                style: 'mapbox://styles/mapbox/dark-v11', // Always dark
                center: hasLocation ? [lng, lat] : [-98.5795, 39.8283],
                zoom: state ? 4 : hasLocation ? (query.get('view') === 'state' ? 6 : 11) : 4,
                projection: 'mercator',
                accessToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN
            })

            const current = map.current
            current.on('mousemove', 'region-fills', event => {
                const properties = event.features?.[0]?.properties
                if (!properties) return
                current.getCanvas().style.cursor = 'pointer'
                const name = properties.zip_code || properties.county_name || properties.state_name
                setHoverPreview(name ? String(name) : '')
            })
            current.on('mouseleave', 'region-fills', () => {
                current.getCanvas().style.cursor = ''
                setHoverPreview('')
            })
            current.on('click', 'region-fills', event => {
                const key = event.features?.[0]?.properties?.region_key
                if (key) pinRegion(key)
            })

            map.current.on('load', async () => {
                try {
                    await loadMapData()
                } catch (error) {
                    console.error('Failed to load map data:', error)
                    showError(
                        'Failed to load map data. Please refresh the page.'
                    )
                }
            })

            map.current.on('error', (e) => {
                console.error('Map error:', e.error)
                showError(
                    'Map failed to load. Please check your connection and refresh.'
                )
            })

            map.current.on('movestart', () => {
                loadGeneration.current++
                clearTimeout(moveTimer)
                if (map.current) cancelMapLoads(map.current)
            })
            map.current.on('moveend', () => {
                clearTimeout(moveTimer)
                moveTimer = setTimeout(() => { void loadMapData() }, 250)
            })

            return () => {
                clearTimeout(moveTimer)
                if (map.current) cancelMapLoads(map.current)
                map.current?.remove()
                map.current = null
                regions.current = null
            }
        } catch (error) {
            console.error('Failed to initialize map:', error)
            showError('Failed to initialize map. Please check your connection.')
        }
    }, [loadMapData, showError, pinRegion])

    const isInitialMount = useRef(true)
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false
            return
        }
        if (!map.current || !map.current.isStyleLoaded()) return
        const timer = setTimeout(() => {
            if (map.current) {
                loadMapData()
            }
        }, 100)
        return () => clearTimeout(timer)
    }, [chargerFilters, loadMapData])

    const [cityOutlineName, setCityOutlineName] = useState('')
    const outlineRequest = useRef(0)
    const showCityOutline = (outline: CityOutline | null) => {
        const current = map.current
        clearSelection()
        const request = ++outlineRequest.current
        if (!current) return
        if (current.getLayer('selected-city-line')) current.removeLayer('selected-city-line')
        if (current.getSource('selected-city')) current.removeSource('selected-city')
        setCityOutlineName('')
        if (!outline) return
        const { geometry, bounds, name } = outline

        function draw() {
            if (!current || current !== map.current || request !== outlineRequest.current) return
            current.addSource('selected-city', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry } })
            current.addLayer({ id: 'selected-city-line', type: 'line', source: 'selected-city',
                paint: { 'line-color': '#fff', 'line-width': 3 } })
            setCityOutlineName(name)
            current.fitBounds(bounds, { padding: 55, duration: 700, maxZoom: 13 })
        }
        if (current.isStyleLoaded()) draw()
        else current.once('idle', draw)
    }

    const handleLocationSelect = (lng: number, lat: number) => {
        if (map.current) {
            map.current.flyTo({ center: [lng, lat], zoom: 12, duration: 2000 })
        }
    }

    return (
        <div className='relative w-full h-screen bg-background overflow-hidden'>
            <div ref={mapContainer} className='w-full h-full' />

            {/* Top Controls - offset for fixed header */}
            <div className='absolute left-4 right-4 z-10 focus-within:z-30 flex flex-col gap-3' style={{ top: 'calc(5rem + var(--service-banner-height, 0px))' }}>
                {/* Centered search with side buttons */}
                <div className='map-toolbar relative flex items-center min-h-[48px]'>
                    {/* Mobile Filter Button - Left Side */}
                    <button
                        aria-label='Open map filters'
                        aria-haspopup='dialog'
                        aria-expanded={showMobileFilters}
                        onClick={() => setShowMobileFilters(true)}
                        className='map-tool map-filter-opener md:hidden'
                    ><SlidersHorizontal size={19}/>
                    </button>

                    {/* Centered Search Bar */}
                    <div className='flex-1 max-w-md mx-auto'>
                        <div className='map-search'>
                            <AddressSearch
                                onCityOutline={showCityOutline}
                                onLocationSelect={handleLocationSelect}
                            />
                            {cityOutlineName && <p className="mt-2 w-fit rounded bg-slate-950 px-3 py-1 text-xs text-white" role="status">
                                ━ {cityOutlineName} · 2020 Census boundary
                            </p>}
                        </div>
                    </div>
                    <MapSupport/>
                </div>
            </div>

            {selection && <SelectedRegionCard selection={selection} filters={chargerFilters} onClose={clearSelection}/>}

            {/* --- LEGEND --- */}
            <div data-map-controls className="explore-controls">
                <div data-map-filters className="explore-filter-slot">
                    <MapFilters filters={chargerFilters} onFilterChange={setChargerFilters} />
                </div>
                <section data-map-legend className="explore-legend" aria-label="Map legend">
                    <div className="legend-heading">
                        <strong>{geography ? 'Viewing ' + ({ State: 'states', County: 'counties', ZIP: 'ZIP areas' }[geography]) :
                            loading ? 'Loading areas…' : 'No areas available'}</strong>
                        {geography && <span>{hoverPreview || 'Tap an area for details'}</span>}
                    </div>
                    <p>{chargerFilters.opportunityMode ? '2030 projected gap · lower is better' : 'Current readiness · higher is better'}</p>
                    {chargerFilters.opportunityMode ? <>
                        <div className="gap-scale" aria-hidden="true"/>
                        <div className="gap-labels"><span>0%</span><span>50%</span><span>100%</span></div>
                    </> : <ul className="readiness-key">
                        {readinessBands.map((band, index) => <li key={band.label}>
                            <i aria-hidden="true" style={{ backgroundColor: band.color }}/>
                            <span>{band.label}</span>
                            <small>{band.minimum}–{index + 1 < readinessBands.length ? readinessBands[index + 1].minimum - 1 : 100}</small>
                        </li>)}
                    </ul>}
                </section>
            </div>

            {loading && (
                <div className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50'>
                    <div className='w-12 h-12 border-2 border-neon-mid border-t-transparent rounded-full animate-spin shadow-[0_0_15px_var(--neon-mid)]'></div>
                </div>
            )}

            <ToastContainer messages={messages} onDismiss={dismissToast} />

            {/* Mobile Filters Modal */}
            {showMobileFilters && (
                <MapFilters
                    filters={chargerFilters}
                    onFilterChange={setChargerFilters}
                    isMobile={true}
                    onClose={() => setShowMobileFilters(false)}
                />
            )}
        </div>
    )
}
