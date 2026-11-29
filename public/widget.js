(function() {
    'use strict';

    const scriptUrl = document.currentScript && document.currentScript.src;
    const API_BASE = scriptUrl ? new URL(scriptUrl).origin : 'https://canicharge.com';
    const WIDGET_VERSION = '1.1.0';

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
        if (score === null) return { label: 'Unrated', color: '#64748b' }
        if (score >= 80) return { label: 'Excellent', color: '#047857' }
        if (score >= 60) return { label: 'Good', color: '#1d4ed8' }
        if (score >= 40) return { label: 'Fair', color: '#9a3412' }
        return { label: 'Poor', color: '#b91c1c' }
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
            apiKey: element.dataset.apiKey || '',
            theme: element.dataset.theme || 'light',
            primaryColor: colorValue(element.dataset.primaryColor, '#2563eb'),
            backgroundColor: colorValue(element.dataset.backgroundColor, ''),
            textColor: colorValue(element.dataset.textColor, ''),
            size: element.dataset.size || 'standard',
            showBranding: element.dataset.showBranding !== 'false',
            showBreakdown: element.dataset.showBreakdown === 'true',
            borderRadius: element.dataset.borderRadius ? parseInt(element.dataset.borderRadius) : 12,
        };
    }

    // Get theme styles
    function getThemeStyles(config) {
        if (config.theme === 'custom') {
            return {
                background: config.backgroundColor || '#ffffff',
                color: config.textColor || '#1f2937',
                primary: config.primaryColor,
                muted: config.theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                border: config.theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
            };
        }
        if (config.theme === 'dark') {
            return {
                background: '#1f2937',
                color: '#f9fafb',
                primary: config.primaryColor,
                muted: 'rgba(255,255,255,0.1)',
                border: 'rgba(255,255,255,0.1)',
            };
        }
        return {
            background: '#ffffff',
            color: '#1f2937',
            primary: config.primaryColor,
            muted: 'rgba(0,0,0,0.05)',
            border: 'rgba(0,0,0,0.1)',
        };
    }

    // Render loading state
    function renderLoading(container, config) {
        const theme = getThemeStyles(config);
        container.innerHTML = `
            <div style="
                padding: 20px;
                background: ${theme.background};
                color: ${theme.color};
                border-radius: ${config.borderRadius}px;
                box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
                font-family: system-ui, -apple-system, sans-serif;
                text-align: center;
            ">
                <div style="color: #9ca3af;">Loading EV Score...</div>
            </div>
        `;
    }

    // Render error state
    function renderError(container, config, message) {
        const theme = getThemeStyles(config);
        container.innerHTML = `
            <div style="
                padding: 20px;
                background: ${theme.background};
                color: ${theme.color};
                border-radius: ${config.borderRadius}px;
                box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
                font-family: system-ui, -apple-system, sans-serif;
                text-align: center;
            ">
                <div style="color: #ef4444;">${escapeHtml(message)}</div>
            </div>
        `;
    }

    function renderCapacityNotice(data) {
        return data.data_quality?.message
            ? `<div role="note" style="flex-basis:100%;font-size:12px;line-height:1.5;opacity:0.75;margin:12px 0;">${escapeHtml(data.data_quality.message)}</div>`
            : '';
    }

    function scoreHeading(data) {
        const band = readinessBand(data.score)
        const number = data.score === null ? '—' : escapeHtml(data.score)
        const scale = data.score === null ? '' : '<small style="font-size:11px">/100</small>'
        return `
            <div style="display:flex;gap:12px;align-items:center">
                <strong style="flex:none;background:${band.color};color:white;border-radius:10px;padding:12px 8px;font-size:26px;line-height:1">
                    ${number}${scale}
                </strong>
                <div>
                    <div style="font-size:12px;font-weight:600">EV Readiness</div>
                    <strong style="font-size:18px">${band.label}</strong>
                    <div style="font-size:13px;overflow-wrap:anywhere">${escapeHtml(data.location)}</div>
                </div>
            </div>`
    }

    function renderWidget(container, config, data) {
        const theme = getThemeStyles(config)
        const compact = config.size === 'compact'
        let breakdown = ''
        if (!compact && config.showBreakdown && data.breakdown) {
            const items = [
                ['Level 2 charging', data.breakdown.nearby_chargers],
                ['Fast charging', data.breakdown.fast_charging],
            ]
            breakdown = items.map(([label, points]) => `
                <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:13px">
                    <span>${label}</span><strong>${escapeHtml(points)}/50</strong>
                </div>
                <progress aria-label="${label}" value="${Number(points)}" max="50"
                    style="display:block;width:100%;height:6px;accent-color:${theme.primary}"></progress>`).join('')
        }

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
            <details style="margin-top:14px;font-size:13px;line-height:1.5">
                <summary style="cursor:pointer">About this score</summary>
                <p>${escapeHtml(data.evidence?.summary || 'Estimated public charging provision.')}</p>
                ${nearby}
                <a style="color:inherit" href="${API_BASE}/methodology">How scores work</a>
            </details>`
        container.innerHTML = `
            <div style="box-sizing:border-box;width:${compact ? '270px' : '320px'};max-width:100%;padding:${compact ? 12 : 18}px;
                font-family:system-ui,sans-serif;background:${theme.background};color:${theme.color};
                border:1px solid ${theme.border};border-radius:${config.borderRadius}px;box-shadow:0 2px 8px rgba(0,0,0,.1)">
                ${scoreHeading(data)}
                ${renderCapacityNotice(data)}
                ${breakdown}
                ${details}
                ${cityZips}
                ${config.showBranding ? '<a style="display:inline-block;margin-top:10px;color:inherit;font-size:11px" href="' + API_BASE + '">Can I Charge?</a>' : ''}
            </div>`
    }

    // Fetch score data
    async function fetchScore(config) {
        const params = new URLSearchParams();
        if (config.address) params.set('address', config.address);
        if (config.zip) params.set('zip', config.zip);
        if (config.city) params.set('city', config.city);
        if (config.county) params.set('county', config.county);
        if (config.state) params.set('state', config.state);
        if (config.lat) params.set('lat', config.lat.toString());
        if (config.lng) params.set('lng', config.lng.toString());

        const url = `${API_BASE}/api/ev-score?${params.toString()}`;

        const response = await fetch(url, {
            headers: config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}
        });
        if (!response.ok) throw new Error('Failed to fetch score');
        return response.json();
    }

    // Initialize a single widget
    async function initWidget(element) {
        const config = parseConfig(element);

        // Validate location is provided
        if (!config.address && !config.zip && !config.state && !config.lat) {
            renderError(element, config, 'Location required');
            return;
        }

        renderLoading(element, config);

        try {
            const data = await fetchScore(config);

            renderWidget(element, config, data);
        } catch {
            renderError(element, config, 'Failed to load score');
        }
    }

    // Initialize all widgets on page
    function initAllWidgets() {
        const widgets = document.querySelectorAll('[data-canicharge]');
        widgets.forEach(initWidget);
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAllWidgets);
    } else {
        initAllWidgets();
    }

    // Expose for manual initialization
    window.CanICharge = {
        version: WIDGET_VERSION,
        init: initAllWidgets,
        initWidget: initWidget,
    };
})();
