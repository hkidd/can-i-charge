import './controls.css'
import Map from '@/components/Map'
import Header from '@/components/Header'

export default async function ExplorePage({ searchParams }: {
    searchParams: Promise<{ mode?: string }>
}) {
    const { mode } = await searchParams
    return (
        <div className='mobile-safe-container'>
            <Header currentPage="map" />
            <Map opportunityMode={mode === 'opportunity'} />
        </div>
    )
}
