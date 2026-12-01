import Header from '@/components/Header'
export default function Methodology() {
    return <div className="scrollable-page guide-page"><Header currentPage="methodology"/><main className='max-w-3xl mx-auto px-6 py-24 text-foreground space-y-6 [&_p]:whitespace-pre-wrap [&_p]:indent-4 [&_p]:leading-relaxed'>
        <h1 className='text-4xl font-bold'>How scores work</h1>
        <p>Does this area have enough public charging for the people who live here and the drivers passing through?  Our readiness score runs from 0 to 100.  A higher score means the area comes closer to meeting both of its charging targets.</p>
        <h2 className='text-2xl font-bold'>What goes into the 100 points?</h2>
        <p>Level 2 charging is useful when a car will be parked for a while, like during a shift at work.  DC fast charging serves drivers who need to get back on the road.  We give each kind up to 50 points.  An area that meets its Level 2 target and half its fast-charging target earns 75 out of 100, regardless of how other places score.</p>
        <p>We base the Level 2 target on how many battery electric cars and plug-in hybrids people own.  We use 2025 state registration figures.  For a city, county, or ZIP code, we estimate how many of those vehicles belong to residents using its share of the state’s Census population.</p>
        <p>For city searches we use 2020 Census place boundaries and population.  A station counts when its coordinates fall inside that boundary, even when its ZIP crosses the city line.  The city result also lists the scores for ZIP areas that overlap it.  Those scores describe each whole ZIP.</p>
        <h2 className='text-2xl font-bold'>How do travelers count?</h2>
        <p>Think of a small town on a busy interstate.  Few people there might own an EV, yet plenty of drivers could need a charge on their way through.  We estimate fast-charging needs two ways.  One uses the number of battery electric vehicles owned locally.  The other uses the area’s share of all US miles driven by passenger cars and light trucks.  We use whichever target is higher because residents also drive on those roads.</p>
        <p>The traffic estimate uses 2023 EPA mileage and assumes EVs make up the same share of traffic as they do nationwide.  For cities, ZIP codes, and counties without matching road data, we assign the area the same share of state mileage as its share of state population.</p>
        <p>Where chargers sit matters, too.  If one county has twice as many fast ports as it needs, the extra ports there earn no credit toward a shortage elsewhere in the state.  We can make this check when county boundaries match at least 95% of the state’s light-duty mileage.  Until a state snapshot includes that detail, we use its statewide totals.  County lines are an approximation.  A station across the line may be the closest stop.</p>
        <h2 className='text-2xl font-bold'>Which chargers count?</h2>
        <p>We count ports at public stations that report anyone can use them.  A station reserved for hotel guests or a station with unclear access earns no credit.  Level 1 ports appear on the map, but only Level 2 and DC fast ports count toward the score.  An area needs port counts from at least 95% of eligible stations to receive a score.</p>
        <p>Choosing a connector or charging speed shows how much of the same area’s need those ports could serve.  Switching the map count between stations and ports just changes what you see on the map.  Even a score of 100 can hide a long stretch between highway stops.  The score can’t tell you whether a particular port is working, how fast it will charge your car, or whether someone is waiting to use it.</p>
        <h2 className='text-2xl font-bold'>What does the 2030 gap mean?</h2>
        <p>Opportunity Mode asks how far today’s chargers would go if the US had 33 million plug-in vehicles in 2030 and today’s travel patterns and regional fleet shares held steady.  <strong>A smaller gap is better.</strong>  A 30% gap means today’s ports cover 70% of the combined charging target in that scenario.</p>
        <h2 className='text-2xl font-bold'>Where do the targets come from?</h2>
        <p>We start with NREL’s national charging study.  Its 2030 scenario calls for 1 million public Level 2 ports and 182,000 public fast ports for 33 million plug-in vehicles.  It assumes 90% of those vehicles are battery electric and 90% have access to charging at home.  We use the study’s ratios to set local targets.  Home charging access can vary from one neighborhood to the next.</p>
        <div className='space-y-2 text-blue-400'>
            <a className='block underline' href='https://afdc.energy.gov/vehicle-registration'>AFDC registration source</a>
            <a className='block underline' href='https://driveelectric.gov/files/2030-charging-network.pdf'>NREL national charging-network study</a>
            <a className='block underline' href='https://gaftp.epa.gov/Air/nei/2023/doc/TSD/calculation-of-emissions.html'>EPA traffic methodology</a>
        </div>
    </main></div>
}
