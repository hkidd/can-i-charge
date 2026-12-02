(function() {
    'use strict';

    const scriptUrl = document.currentScript && document.currentScript.src;
    const API_BASE = scriptUrl ? new URL(scriptUrl).origin : 'https://canicharge.com';
    const WIDGET_VERSION = '2.2.0';
    if (window.CanICharge?.version === WIDGET_VERSION) return;
    const activeWidgets = new WeakMap();

    function escapeHtml(value) {
        const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(value == null ? '' : value).replace(/[&<>"']/g, character => entities[character]);
    }

    function colorValue(value, fallback) {
        // Widget color options use hex colors, never arbitrary HTML or CSS.
        return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value || '')
            ? value : fallback;
    }

    // Use the same readiness bands as the map.
    function readinessBand(score) {
        if (score === null) return { label: 'Unrated', color: '#87908c' }
        if (score >= 80) return { label: 'Excellent', color: '#cbe3bd' }
        if (score >= 60) return { label: 'Good', color: '#8eaa8e' }
        if (score >= 40) return { label: 'Fair', color: '#e5b578' }
        return { label: 'Poor', color: '#a76c56' }
    }

    // Parse config from data attributes
    function parseConfig(element) {
        return {
            address: element.dataset.address || '',
            zip: element.dataset.zip || '',
            city: element.dataset.city || '',
            county: element.dataset.county || '',
            state: element.dataset.state || '',
            lat: element.dataset.lat ? parseFloat(element.dataset.lat) : null,
            lng: element.dataset.lng ? parseFloat(element.dataset.lng) : null,
            publisher: element.dataset.publisher || '',
            example: element.dataset.example || '',
            preview: element.dataset.preview === 'true',
            theme: element.dataset.theme || 'dark',
            primaryColor: colorValue(element.dataset.primaryColor, ''),
            backgroundColor: colorValue(element.dataset.backgroundColor, ''),
            textColor: colorValue(element.dataset.textColor, ''),
            size: element.dataset.size || 'standard',
            showBreakdown: element.dataset.showBreakdown === 'true',
            borderRadius: element.dataset.borderRadius ? parseInt(element.dataset.borderRadius) : 8,
        };
    }

    // Get theme styles
    function getThemeStyles(config) {
        const dark = config.theme === 'dark' || config.theme === 'glass'
        const custom = config.theme === 'custom'
        return {
            background: custom && config.backgroundColor || (dark ? '#172320' : '#f6f5ef'),
            color: custom && config.textColor || (dark ? '#f6f5ef' : '#172320'),
            primary: config.primaryColor || (dark ? '#ffca7f' : '#78501c'),
            border: dark ? '#516159' : '#bac3b9',
        }
    }

    function frameStyle(config, theme) {
        const compact = config.size === 'compact'
        return `box-sizing:border-box;width:${compact ? 270 : 320}px;height:${compact ? 150 : 310}px;max-width:100%;
            display:flex;flex-direction:column;padding:${compact ? 12 : 18}px;overflow:hidden;
            font:13px/1.45 system-ui,sans-serif;overflow-wrap:anywhere;background:${theme.background};color:${theme.color};
            border:1px solid ${theme.border};border-radius:${config.borderRadius}px;box-shadow:0 3px 12px rgba(0,0,0,.12)`
    }

    function renderStatus(container, config, role, message) {
        container.innerHTML = `<div style="${frameStyle(config, getThemeStyles(config))};justify-content:center;text-align:center">
            <div role="${role}">${escapeHtml(message)}</div></div>`
    }

    function renderCapacityNotice(data) {
        if (data.data_quality?.reporting_fraction >= 0.99) return ''
        return data.data_quality?.message
            ? `<div role="note" style="flex-basis:100%;font-size:12px;line-height:1.5;opacity:0.75;margin:12px 0;">${escapeHtml(data.data_quality.message)}</div>`
            : '';
    }

    function scoreHeading(data, compact, theme) {
        const band = readinessBand(data.score)
        const rated = Number.isFinite(data.score)
        const progress = rated ? Math.min(100, Math.max(0, data.score)) : 0
        const arc = 'M19.6 78.4 A43 43 0 1 1 80.4 78.4'
        return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:9px">
                <div style="min-width:0">
                    <div style="font:600 10px/1.4 ui-monospace,monospace;letter-spacing:.1em">EV READINESS</div>
                    <strong style="display:block;margin:5px 0 7px;font-size:${compact ? 19 : 23}px;line-height:1.12;letter-spacing:-.035em;overflow-wrap:anywhere">${escapeHtml(data.location)}</strong>
                    <span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600">
                        <i aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:${band.color};border:1px solid #17232055"></i>${band.label}</span>
                </div>
                <div style="position:relative;flex:0 1 ${compact ? 94 : 110}px;min-width:68px;aspect-ratio:100/90">
                    <svg aria-hidden="true" viewBox="0 0 100 90" width="100%" height="100%" style="display:block;position:absolute;inset:0">
                        <path d="${arc}" pathLength="100" fill="none" stroke="currentColor" opacity=".22" stroke-width="6"/>
                        ${progress > 0 ? `<path d="${arc}" pathLength="100" fill="none" stroke="${theme.primary}" stroke-width="6" stroke-dasharray="${progress} 100"/>` : ''}
                        <path d="M25.25 72.75 A35 35 0 1 1 74.75 72.75" pathLength="100" fill="none" stroke="currentColor" opacity=".55" stroke-width="2" stroke-dasharray="0.6 4.4"/>
                    </svg>
                    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-top:6px;line-height:1">
                        <strong style="font-size:${compact ? 29 : 35}px;letter-spacing:-.065em;font-variant-numeric:tabular-nums">${rated ? escapeHtml(data.score) : '—'}</strong>
                        ${rated ? '<small style="font:10px/1.3 ui-monospace,monospace">/ 100</small>' : ''}
                    </div>
                </div>
            </div>`
    }

    function renderWidget(container, config, data) {
        const theme = getThemeStyles(config)
        const compact = config.size === 'compact'
        const items = data.breakdown ? [
            ['Level 2 charging', data.breakdown.nearby_chargers, data.evidence?.level2_ports, data.evidence?.target_level2_ports],
            ['Fast charging', data.breakdown.fast_charging, data.evidence?.fast_ports, data.evidence?.target_fast_ports],
        ] : []
        const breakdown = !compact && config.showBreakdown ? items.map(([label, points]) => `
            <div style="display:flex;justify-content:space-between;gap:12px;border-top:1px solid ${theme.border};padding-top:7px;margin-top:7px;font-size:13px">
                <span>${label}</span><strong>${readinessBand(points * 2).label}</strong>
            </div>`).join('') : ''
        const format = value => value.toLocaleString('en-US', { maximumFractionDigits: 1 })
        const section = (title, description) => `<dt style="margin-top:10px;font-weight:650">${title}</dt><dd style="margin:2px 0 0">${description}</dd>`
        const explanation = items.map(([label, points, ports, target]) => {
            const counts = Number.isFinite(ports) && Number.isFinite(target) ? `${format(ports)} reported ports against a target of ${format(target)}. ` : ''
            const e = data.evidence
            const geography = label === 'Fast charging' && e && e.fast_coverage < Math.min(1, ports / target)
                ? ' Some counties fall short even with extra ports elsewhere.' : ''
            return section(label, counts + `Earned ${escapeHtml(points)}/50 points.` + geography)
        }).join('')
        const ranges = ['Poor · 0–19', 'Fair · 20–29', 'Good · 30–39', 'Excellent · 40–50']
        const ratingGuide = items.length ? section('Rating ranges',
            '<ul style="display:grid;grid-template-columns:1fr 1fr;list-style:none;margin:0;padding:0">' +
            ranges.map(range => `<li>${range}</li>`).join('') + '</ul>') +
            section('Overall score', 'Add the Level 2 and fast-charging points for a score out of 100.') : ''
        const e = data.evidence
        const demand = Number.isFinite(e?.estimated_plugin_vehicles) ? section('Estimated demand',
            `${format(Math.round(e.estimated_plugin_vehicles))} plug-in vehicles, based on ${escapeHtml(e.registration_year)} state registrations${e.fleet_basis === 'population_estimate' ? ' and the area’s share of the state population' : ''}. ` +
            (e.traffic_basis === 'regional_2023' ? 'Regional traffic informs the fast-charging target.' : e.traffic_basis === 'state_2023_proxy' ? 'Local traffic is estimated from statewide mileage.' : 'Traffic data is unavailable, so demand uses the vehicle estimate alone.')) : ''

        let nearby = ''
        if (data.chargers && data.region?.match !== 'requested_region') {
            const nearest = data.chargers.nearest
            nearby = `<p>${escapeHtml(data.chargers.within_5_miles)} stations within 5 miles of this location.
                ${nearest ? 'Closest: ' + escapeHtml(nearest.name) + ' (' + escapeHtml(data.nearest_charger_miles?.toFixed(1)) + ' mi).' : ''}</p>`
        }
        let cityZips = ''
        if (!compact && data.region?.type === 'city' && data.region.zips?.length) {
            const rows = data.region.zips.map(area =>
                `<li>ZIP ${escapeHtml(area.zip)} · ${escapeHtml(area.score ?? 'Unrated')}</li>`
            )
            cityZips = `<details style="margin-top:10px;font-size:13px">
                <summary style="cursor:pointer">ZIP areas overlapping this city (${rows.length})</summary>
                <p>Each ZIP score covers the whole ZIP, including any part outside city limits.</p>
                <ul style="max-height:12rem;overflow:auto">${rows.join('')}</ul></details>`
        }
        const details = compact ? '' : `
            <div data-explanation hidden tabindex="0" role="region" aria-label="Score explanation for ${escapeHtml(data.location)}"
                style="min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;font-size:13px;line-height:1.5">
                <strong>${escapeHtml(data.location)}</strong>
                <dl style="margin:8px 0 12px">${explanation}${demand}${ratingGuide}</dl>
                ${!explanation && !demand ? '<p>' + escapeHtml(data.evidence?.summary || 'Estimated public charging provision.') + '</p>' : ''}
                ${nearby}${cityZips}
                <a style="color:inherit" href="${API_BASE}/methodology">How scores work</a>
            </div>`
        container.innerHTML = `
            <div style="${frameStyle(config, theme)}">
                <div data-score-face style="min-height:0;flex:1;overflow:auto">
                    ${scoreHeading(data, compact, theme)}
                    ${renderCapacityNotice(data)}
                    ${breakdown}
                </div>
                ${compact ? '' : `<button type="button" data-switch-view aria-expanded="false"
                    style="flex:none;align-self:flex-start;margin:0;padding:6px 2px;border:0;background:transparent;color:${theme.primary};font:600 13px/1.45 system-ui;cursor:pointer">
                    About this score</button>`}
                ${details}
                <a style="display:block;flex:none;border-top:1px solid ${theme.border};padding-top:6px;margin-top:6px;color:inherit;font-size:12px" href="${API_BASE}">Powered by Can I Charge?</a>
            </div>`
        if (compact) return
        const toggle = container.querySelector('[data-switch-view]')
        const face = container.querySelector('[data-score-face]')
        const explanationPanel = container.querySelector('[data-explanation]')
        toggle.onclick = () => {
            const opening = explanationPanel.hidden
            explanationPanel.hidden = !opening
            face.hidden = opening
            toggle.textContent = opening ? '← Back to score' : 'About this score'
            toggle.setAttribute('aria-expanded', String(opening))
            if (opening) explanationPanel.scrollTop = 0
            toggle.focus({ preventScroll: true })
        }
    }

    // Fetch score data
    async function fetchScore(config) {
        const params = new URLSearchParams();
        if (config.address) params.set('address', config.address);
        if (config.zip) params.set('zip', config.zip);
        if (config.city) params.set('city', config.city);
        if (config.county) params.set('county', config.county);
        if (config.state) params.set('state', config.state);
        if (config.lat !== null) params.set('lat', config.lat.toString());
        if (config.lng !== null) params.set('lng', config.lng.toString());

        if (config.preview && window.location.origin === API_BASE) {
            const response = await fetch(`${API_BASE}/api/widget-preview?${params}`)
            if (!response.ok) throw new Error('Preview unavailable')
            return response.json()
        }
        if (!config.example && !config.publisher) throw new Error('Publisher ID required')
        params.set('publisher', config.publisher)
        const url = config.example
            ? `${API_BASE}/api/score-examples/${encodeURIComponent(config.example)}`
            : `${API_BASE}/api/widget-score?${params}`
        const response = await fetch(url, { credentials: 'omit' })
        if (!response.ok) throw new Error(response.status === 429 ? 'Usage limit reached' : 'Score unavailable')
        return response.json();
    }

    // Initialize a single widget
    async function initWidget(element, automatic = false) {
        const config = parseConfig(element);

        const signature = JSON.stringify(config);
        if (automatic && activeWidgets.get(element)?.signature === signature) return;
        const request = { signature };
        activeWidgets.set(element, request);

        // Validate location is provided
        if (!config.address && !config.zip && !config.state && config.lat === null) {
            renderStatus(element, config, 'alert', 'Location required');
            return;
        }

        renderStatus(element, config, 'status', 'Loading EV score…');

        try {
            const data = await fetchScore(config);

            if (activeWidgets.get(element) === request) renderWidget(element, config, data);
        } catch (error) {
            if (activeWidgets.get(element) !== request) return;
            const message = error.message === 'Usage limit reached' ? 'Monthly or short-term usage limit reached.' : 'This score is currently unavailable.'
            renderStatus(element, config, 'alert', message)
            const link = document.createElement('a')
            link.href = API_BASE
            link.textContent = 'Explore Can I Charge'
            link.style.color = 'inherit'
            element.firstElementChild.append(link)
        }
    }

    // Initialize all widgets on page
    function initAllWidgets() {
        const widgets = document.querySelectorAll('[data-canicharge]');
        widgets.forEach(element => initWidget(element, true));
    }

    // Listing apps can reuse a card or insert a new one after the page loads.
    function start() {
        initAllWidgets();
        const selector = '[data-canicharge]';
        const observer = new MutationObserver(records => {
            const changed = new Set();
            for (const record of records) {
                if (record.type === 'attributes') {
                    if (record.target.matches(selector)) changed.add(record.target);
                    else if (record.attributeName === 'data-canicharge') activeWidgets.delete(record.target);
                    continue;
                }
                for (const node of record.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    if (node.matches(selector)) changed.add(node);
                    node.querySelectorAll(selector).forEach(widget => changed.add(widget));
                }
            }
            for (const widget of changed) {
                if (widget.isConnected) initWidget(widget, true);
            }
        });
        observer.observe(document.documentElement, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['data-canicharge', 'data-publisher', 'data-address', 'data-zip',
                'data-city', 'data-county', 'data-state', 'data-lat', 'data-lng', 'data-size']
        });
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }

    // Expose for manual initialization
    window.CanICharge = {
        version: WIDGET_VERSION,
        init: initAllWidgets,
        initWidget: initWidget,
    };
})();
