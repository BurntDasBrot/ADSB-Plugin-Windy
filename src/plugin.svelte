<script>
    import { onMount, onDestroy } from 'svelte';
    import { map } from '@windy/map';

    let planes = [];
    let radarInterval;
    
    // NEW UI CONTROLS
    let pluginActive = true;
    let searchQuery = '';
    
    let totalFound = 0;
    let currentlyVisible = 0;
    let apiStatus = "Starting scanner...";
    
    let activeTrackLine = null;
    let isScanning = false;

    // THE DECODERS
    const airportDB = {
        "CYMM": "Fort McMurray", "CYEG": "Edmonton", "CYYC": "Calgary", 
        "CYVR": "Vancouver", "CYYZ": "Toronto", "CYUL": "Montreal", 
        "CYOW": "Ottawa", "CYHZ": "Halifax", "CYWG": "Winnipeg", 
        "CYXE": "Saskatoon", "CYQR": "Regina", "CYXY": "Whitehorse", 
        "CYZF": "Yellowknife", "CYLW": "Kelowna", "CYQQ": "Comox",
        "KSEA": "Seattle", "KLAX": "Los Angeles", "KJFK": "New York (JFK)"
    };

    const airlineDB = {
        "ACA": "Air Canada", "JZA": "Air Canada Express (Jazz)", "ROU": "Air Canada Rouge",
        "WJA": "WestJet", "WEN": "WestJet Encore", "WSW": "Swoop", 
        "POE": "Porter Airlines", "TSC": "Air Transat", "SWG": "Sunwing",
        "CPE": "Canadian North", "FLA": "KF Cargo", "CJT": "Cargojet",
        "NTA": "Air North", "PAG": "Perimeter Aviation", "MAL": "Morningstar Air Express",
        "DAL": "Delta Airlines", "UAL": "United Airlines", "AAL": "American Airlines",
        "ASA": "Alaska Airlines", "QXE": "Horizon Air"
    };

    const svgs = {
        widebody: (color) => `<path d="M12,1 L14,5 L23,13 L23,15 L14,12.5 L14,18 L18,21 L18,22 L12,21 L6,22 L6,21 L10,18 L10,12.5 L1,15 L1,13 L10,5 Z" fill="${color}" stroke="#111" stroke-width="1"/>`,
        narrowbody: (color) => `<path d="M12,2 L13.5,6 L21,13 L21,14.5 L13.5,12.5 L13.5,19 L17,21.5 L17,22.5 L12,21.5 L7,22.5 L7,21.5 L10.5,19 L10.5,12.5 L3,14.5 L3,13 L10.5,6 Z" fill="${color}" stroke="#111" stroke-width="1"/>`,
        regionalJet: (color) => `<path d="M12,2 L13.5,6 L19,12 L19,13.5 L13.5,11.5 L13.5,17 C15,17 15.5,18 15.5,19 L17,20 L17,22 L7,22 L7,20 L8.5,19 C8.5,18 9,17 10.5,17 L10.5,11.5 L5,13.5 L5,12 L10.5,6 Z" fill="${color}" stroke="#111" stroke-width="1"/>`,
        turboprop: (color) => `<path d="M12,2 L13.5,4 L13.5,9 L23,9 L23,10.5 L13.5,10.5 L13.5,20 L16,20 L16,22 L8,22 L8,20 L10.5,20 L10.5,10.5 L1,10.5 L1,9 L10.5,9 L10.5,4 Z" fill="${color}" stroke="#111" stroke-width="1"/>`,
        lightProp: (color) => `<path d="M12,2 L14,4 L14,10 L22,10 L22,12 L14,12 L14,19 L17,19 L17,21 L7,21 L7,19 L10,19 L10,12 L2,12 L2,10 L10,10 L10,4 Z" fill="${color}" stroke="#111" stroke-width="1"/>`,
        heli: (color) => `
            <path d="M 11.5 13 L 11.5 21 L 10 21 L 10 23 L 14 23 L 14 21 L 12.5 21 L 12.5 13 C 14 12 15 9 14 5 C 13 2 11 2 10 5 C 9 9 10 12 11.5 13 Z" fill="${color}" stroke="#111" stroke-width="1"/>
            <path d="M12,1 L12,15 M5,8 L19,8" stroke="#222" stroke-width="1.5" stroke-linecap="round"/>
            <circle cx="12" cy="8" r="1.5" fill="#111" />
        `
    };

    function getAircraftInfo(plane, color) {
        const cat = plane.category || "";
        const desc = (plane.desc || "").toUpperCase(); 
        const typeCode = (plane.t || "").toUpperCase(); 
        
        let detailedName = "Unknown Aircraft";
        if (desc && typeCode) detailedName = `${desc} (${typeCode})`;
        else if (desc) detailedName = desc;
        else if (typeCode) detailedName = `Type: ${typeCode}`;
        
        let iconFunc = svgs.narrowbody; 
        let isHeli = false;

        if (typeCode.startsWith('B77') || typeCode.startsWith('B78') || typeCode.startsWith('B76') || typeCode.startsWith('B74') || typeCode.startsWith('A33') || typeCode.startsWith('A35') || typeCode.startsWith('A38')) {
            iconFunc = svgs.widebody;
        } else if (typeCode.startsWith('CRJ') || typeCode.startsWith('E17') || typeCode.startsWith('E19') || typeCode.startsWith('ERJ')) {
            iconFunc = svgs.regionalJet;
        } else if (typeCode.startsWith('DH8') || typeCode.startsWith('Q40') || typeCode.startsWith('AT7') || typeCode.startsWith('AT4')) {
            iconFunc = svgs.turboprop;
        } else if (typeCode.startsWith('DHC2') || typeCode.startsWith('DHC3') || typeCode.startsWith('DHC6') || typeCode.startsWith('C208') || typeCode.startsWith('PC1') || typeCode.startsWith('C1') || typeCode.startsWith('C2')) {
            iconFunc = svgs.lightProp;
        } else if (typeCode.startsWith('B73') || typeCode.startsWith('A31') || typeCode.startsWith('A32') || typeCode.startsWith('BCS')) {
            iconFunc = svgs.narrowbody;
        } else if (cat === 'A7' || desc.includes('HELICOPTER') || desc.includes('ROTORCRAFT') || typeCode.startsWith('AS5') || typeCode.startsWith('B06') || typeCode.startsWith('B41') || typeCode.startsWith('R44')) {
            iconFunc = svgs.heli;
            isHeli = true;
        }

        return { name: detailedName, isHeli: isHeli, svgContent: iconFunc(color) }; 
    }

    function getFlightState(planeData, altitudeFeet) {
        const verticalRate = planeData.baro_rate || planeData.geom_rate || 0;
        const speedKnots = planeData.gs || 0;
        
        if (planeData.alt_baro === 'ground' || (altitudeFeet < 100 && speedKnots < 40)) {
            return { color: '#ffffff', statusText: 'On Ground', rateText: '' };
        }
        
        if (verticalRate > 250) {
            return { color: '#2ed573', statusText: 'Climbing', rateText: `(↑ ${verticalRate} ft/min)` };
        } else if (verticalRate < -250) {
            return { color: '#ff4757', statusText: 'Descending', rateText: `(↓ ${Math.abs(verticalRate)} ft/min)` };
        } else {
            return { color: '#48dbfb', statusText: 'Cruising', rateText: '(Level)' };
        }
    }

    // Reactively watch for toggle changes to clear the map
    $: if (!pluginActive) {
        clearPlanes();
        apiStatus = "⏸️ Plugin Paused";
        currentlyVisible = 0;
    } else {
        if (!isScanning) scanTheSkies();
    }

    function clearPlanes() {
        planes.forEach(plane => map.removeLayer(plane));
        planes = [];
        if (activeTrackLine) {
            map.removeLayer(activeTrackLine);
            activeTrackLine = null;
        }
    }

    async function scanTheSkies() {
        // Stop if toggle is off or already scanning
        if (!pluginActive || isScanning) return;
        
        isScanning = true;
        apiStatus = "Scanning Airplanes.live...";

        const center = map.getCenter();
        const bounds = map.getBounds();
        const radiusMeters = center.distanceTo(bounds.getNorthEast());
        const radiusNm = Math.max(1, Math.min(Math.round(radiusMeters * 0.000539957), 250));

        const url = `https://api.airplanes.live/v2/point/${center.lat}/${center.lng}/${radiusNm}`;

        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                apiStatus = `⚠️ Network hiccup. Retrying shortly...`;
                isScanning = false;
                return; 
            }

            const data = await response.json();
            
            if (data && data.ac) {
                clearPlanes();
                
                let localVisible = 0;
                totalFound = data.ac.length; 
                apiStatus = "✅ Active & Tracking";
                
                data.ac.forEach(planeData => {
                    const callsign = planeData.flight ? planeData.flight.trim() : "Unknown";
                    const registration = planeData.r ? planeData.r.trim() : "N/A";
                    
                    // NEW: Search Filter Logic
                    if (searchQuery) {
                        const query = searchQuery.toLowerCase();
                        const flightMatch = callsign.toLowerCase().includes(query);
                        const regMatch = registration.toLowerCase().includes(query);
                        if (!flightMatch && !regMatch) return; // Skip if no match
                    }

                    const hex = planeData.hex; 
                    const latitude = planeData.lat;
                    const longitude = planeData.lon;
                    
                    const altitudeFeet = planeData.alt_baro === 'ground' ? 0 : (planeData.alt_baro || planeData.alt_geom || 0);
                    const speedKnots = Math.round(planeData.gs || 0); 
                    const heading = planeData.track || planeData.mag_heading || 0;
                    
                    const flightState = getFlightState(planeData, altitudeFeet);
                    const craftInfo = getAircraftInfo(planeData, flightState.color);
                    
                    if (latitude && longitude) {
                        localVisible++; 
                        
                        const iconHtml = `
                            <div style="transform: rotate(${heading}deg); width: 24px; height: 24px;">
                                <svg viewBox="0 0 24 24" width="24" height="24">
                                    ${craftInfo.svgContent}
                                </svg>
                            </div>
                        `;

                        const marker = L.marker([latitude, longitude], {
                            icon: L.divIcon({
                                html: iconHtml,
                                className: 'clear-icon', 
                                iconSize: [24, 24],
                                iconAnchor: [12, 12]
                            })
                        });

                        const basicHtml = `
                            <div style="font-family: sans-serif; min-width: 200px;">
                                <b style="font-size: 15px; border-bottom: 1px solid #ccc; display: block; padding-bottom: 4px; margin-bottom: 6px;">✈ ${callsign}</b>
                                <div style="font-size: 12px; margin-bottom: 8px;">
                                    <b>Tail #:</b> ${registration}<br>
                                    <span style="color: #feca57; font-weight: bold;">${craftInfo.name}</span>
                                </div>
                                <div style="background: rgba(0,0,0,0.05); padding: 6px; border-radius: 4px; border-left: 3px solid ${flightState.color}; margin-bottom: 6px;">
                                    <div style="font-size: 16px; font-weight: bold; color: #111;">
                                        ${altitudeFeet === 0 ? 'GROUND' : altitudeFeet.toLocaleString() + ' ft'}
                                    </div>
                                    <div style="font-size: 11px; color: ${flightState.color === '#ffffff' ? '#666' : flightState.color}; font-weight: bold; text-shadow: 0px 0px 1px rgba(0,0,0,0.2);">
                                        ${flightState.statusText} ${flightState.rateText}
                                    </div>
                                </div>
                                <div style="font-size: 13px;"><b>Speed:</b> ${speedKnots} kts</div>
                                <hr style="margin: 6px 0; border: 0; border-top: 1px solid #ccc;">
                                <i>📡 Searching OpenSky for route data...</i>
                            </div>
                        `;
                        marker.bindPopup(basicHtml);

                        marker.on('popupopen', async () => {
                            if (activeTrackLine) { map.removeLayer(activeTrackLine); activeTrackLine = null; }

                            let airlineCode = callsign.length >= 3 ? callsign.substring(0, 3).toUpperCase() : "";
                            let airlineName = airlineDB[airlineCode] || "Private / Charter";
                            
                            let routeText = `<span style='color: #666;'><b>Operator:</b> ${airlineName}<br>(Destination encrypted by ATC)</span>`;
                            let hasTrack = false;

                            if (callsign !== "Unknown") {
                                try {
                                    const routeUrl = `https://opensky-network.org/api/routes?callsign=${callsign}`;
                                    const routeRes = await fetch(routeUrl);
                                    if (routeRes.ok) {
                                        const routeData = await routeRes.json();
                                        if (routeData && routeData.route && routeData.route.length >= 2) {
                                            const originCode = routeData.route[0];
                                            const destCode = routeData.route[1];
                                            
                                            const originName = airportDB[originCode] ? `${airportDB[originCode]} (${originCode})` : originCode;
                                            const destName = airportDB[destCode] ? `${airportDB[destCode]} (${destCode})` : destCode;
                                            
                                            routeText = `<span style="color: #48dbfb;"><b>Route:</b><br>${originName} ➔ ${destName}</span>`;
                                        }
                                    }
                                } catch (e) {} 
                            }

                            try {
                                const trackUrl = `https://opensky-network.org/api/tracks/all?icao24=${hex}&time=0`;
                                const trackRes = await fetch(trackUrl);
                                if (trackRes.ok) {
                                    const trackData = await trackRes.json();
                                    if (trackData && trackData.path) {
                                        const latlngs = trackData.path
                                            .filter(p => p[1] !== null && p[2] !== null)
                                            .map(p => [p[1], p[2]]);
                                        if (latlngs.length > 0) {
                                            activeTrackLine = L.polyline(latlngs, { color: '#feca57', weight: 3, dashArray: '5, 5' }).addTo(map);
                                            hasTrack = true;
                                        }
                                    }
                                }
                            } catch (e) {} 

                            const flightAwareLink = callsign !== "Unknown" 
                                ? `<a href="https://flightaware.com/live/flight/${callsign}" target="_blank" style="display: block; text-align: center; margin-top: 8px; padding: 6px; background: #2ed573; color: #111; text-decoration: none; font-weight: bold; border-radius: 4px; font-size: 12px;">📊 View Live Flight Plan</a>` 
                                : '';

                            marker.setPopupContent(`
                                <div style="font-family: sans-serif; min-width: 200px;">
                                    <b style="font-size: 15px; border-bottom: 1px solid #ccc; display: block; padding-bottom: 4px; margin-bottom: 6px;">✈ ${callsign}</b>
                                    <div style="font-size: 12px; margin-bottom: 8px;">
                                        <b>Tail #:</b> ${registration}<br>
                                        <span style="color: #feca57; font-weight: bold;">${craftInfo.name}</span>
                                    </div>
                                    <div style="background: rgba(0,0,0,0.05); padding: 6px; border-radius: 4px; border-left: 3px solid ${flightState.color}; margin-bottom: 6px;">
                                        <div style="font-size: 16px; font-weight: bold; color: #111;">
                                            ${altitudeFeet === 0 ? 'GROUND' : altitudeFeet.toLocaleString() + ' ft'}
                                        </div>
                                        <div style="font-size: 11px; color: ${flightState.color === '#ffffff' ? '#666' : flightState.color}; font-weight: bold; text-shadow: 0px 0px 1px rgba(0,0,0,0.2);">
                                            ${flightState.statusText} ${flightState.rateText}
                                        </div>
                                    </div>
                                    <div style="font-size: 13px; line-height: 1.4;">
                                        <b>Speed:</b> ${speedKnots} kts<br>
                                        ${routeText}
                                    </div>
                                    ${!hasTrack ? '<i style="color: #ff6b6b; font-size: 11px; margin-top: 4px; display: block;">(Historical track unavailable)</i>' : ''}
                                    ${flightAwareLink}
                                </div>
                            `);
                        });

                        marker.on('popupclose', () => {
                            if (activeTrackLine) { map.removeLayer(activeTrackLine); activeTrackLine = null; }
                        });

                        marker.addTo(map);
                        planes.push(marker);
                    }
                });
                currentlyVisible = localVisible;
            } else {
                apiStatus = "☁️ No aircraft detected in this radius.";
            }
        } catch (error) {
            console.error("Radar error:", error);
            apiStatus = "⚠️ Connection unstable. Keeping last known data...";
        } finally {
            isScanning = false;
        }
    }

    onMount(() => {
        scanTheSkies();
        radarInterval = setInterval(scanTheSkies, 15000); 
    });

    onDestroy(() => {
        clearInterval(radarInterval);
        clearPlanes();
    });
</script>

<div class="plugin__mobile-header">ADSB Radar</div>
<section class="plugin__content">
    <h2>ADSB Plugin</h2>
    
    <div class="control-box toggle-container">
        <label>
            <input type="checkbox" bind:checked={pluginActive} />
            <b>Enable ADSB Layer</b>
        </label>
    </div>

    <div class="control-box">
        <input 
            type="text" 
            placeholder="Search Flight or Reg (e.g. C-GERP, WEN3366)" 
            bind:value={searchQuery}
            on:input={() => { if(pluginActive) scanTheSkies(); }}
            class="search-input"
            disabled={!pluginActive}
        />
    </div>

    <div class="status-box" style="opacity: {pluginActive ? '1' : '0.5'};">
        <div style="margin-bottom: 5px; font-weight: bold; color: {apiStatus.includes('ERROR') || apiStatus.includes('⚠️') ? '#feca57' : '#2ed573'};">
            {apiStatus}
        </div>
        Aircraft in area: <b>{totalFound}</b><br>
        Currently displaying: <b>{currentlyVisible}</b>
    </div>

    <div class="legend" style="opacity: {pluginActive ? '1' : '0.5'};">
        <b>Flight State Key:</b><br>
        <span style="color: #2ed573; font-size: 18px;">■</span> Climbing<br>
        <span style="color: #48dbfb; font-size: 18px;">■</span> Cruising (Level)<br>
        <span style="color: #ff4757; font-size: 18px;">■</span> Descending<br>
        <span style="color: #ffffff; font-size: 18px; text-shadow: 0 0 1px #000;">■</span> On Ground
    </div>

    <button on:click={scanTheSkies} disabled={!pluginActive} style="opacity: {pluginActive ? '1' : '0.5'};">
        Force Radar Sweep
    </button>
</section>

<style>
    .plugin__content { padding: 15px; }
    
    .control-box { background: rgba(255, 255, 255, 0.1); padding: 10px; border-radius: 5px; margin-bottom: 12px; border: 1px solid rgba(255, 255, 255, 0.2); }
    .toggle-container label { display: flex; align-items: center; gap: 10px; cursor: pointer; font-size: 15px; }
    .toggle-container input { cursor: pointer; width: 18px; height: 18px; }
    
    .search-input { width: 100%; padding: 8px; border-radius: 4px; border: 1px solid #555; background: #222; color: white; font-size: 14px; box-sizing: border-box; }
    .search-input:disabled { background: #444; cursor: not-allowed; }
    
    .status-box { background: rgba(0, 0, 0, 0.2); padding: 10px; margin-bottom: 15px; border-radius: 5px; font-size: 13px; line-height: 1.5; transition: all 0.3s ease; }
    .legend { background: rgba(0,0,0,0.2); padding: 10px; border-radius: 5px; font-size: 13px; margin-bottom: 15px; line-height: 1.6; transition: all 0.3s ease; }
    
    button { background-color: #ff0000; color: white; border: none; padding: 10px 15px; cursor: pointer; border-radius: 5px; font-weight: bold; width: 100%; margin-top: 5px; transition: all 0.3s ease; }
    button:hover:not(:disabled) { background-color: #cc0000; }
    button:disabled { cursor: not-allowed; }
    
    :global(.clear-icon) { background: transparent !important; border: none !important; }
</style>