'use client';

import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

interface Facility {
  id: number;
  name: string;
  type: string;
  lat: number;
  lng: number;
  beds_total: number;
  contact: string;
}

export default function DistrictMap() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [leafletLoaded, setLeafletLoaded] = useState(false);
  const [L, setL] = useState<any>(null);
  const [mapContainerId] = useState(`map-${Math.floor(Math.random() * 100000)}`);

  useEffect(() => {
    // Dynamically load leaflet on the client side
    if (typeof window !== 'undefined') {
      import('leaflet').then((leafletInstance) => {
        setL(leafletInstance.default);
        // Include leaflet CSS
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        setLeafletLoaded(true);
      }).catch(() => {
        toast.error('Failed to initialize maps module');
      });
    }
  }, []);

  useEffect(() => {
    if (!leafletLoaded || !L) return;

    // Fetch facilities
    fetch('/api/facilities')
      .then((res) => res.json())
      .then((data) => {
        const facs = data.facilities || [];
        setFacilities(facs);

        // Center map to Varanasi (our core seeds)
        const map = L.map(mapContainerId, {
          center: [25.3176, 82.9739],
          zoom: 12,
          zoomControl: false,
          maxZoom: 18,
          minZoom: 10,
        });

        // Add premium Dark Mode CartoDB tile layer
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; <a href="https://carto.com/">CartoDB</a> contributors',
        }).addTo(map);

        // Map controls styling
        L.control.zoom({ position: 'bottomright' }).addTo(map);

        // Render markers
        facs.forEach((f: Facility) => {
          const color = f.type === 'DH' ? '#2E86AB' : f.type === 'CHC' ? '#8F3985' : '#00C897';
          const iconHtml = `
            <div style="
              width: 14px; 
              height: 14px; 
              border-radius: 50%; 
              background-color: ${color}; 
              box-shadow: 0 0 10px ${color}, 0 0 4px #fff;
              border: 2px solid white;
              animation: map-pulse 2s infinite ease-in-out;
            "></div>
          `;

          const customIcon = L.divIcon({
            html: iconHtml,
            className: 'custom-leaflet-marker',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          });

          L.marker([f.lat, f.lng], { icon: customIcon })
            .addTo(map)
            .bindPopup(`
              <div style="font-family: var(--font-inter, sans-serif); padding: 4px; color: #1e293b;">
                <h4 style="margin: 0 font-weight: 700; font-size: 13px; color: #0f172a;">${f.name}</h4>
                <p style="margin: 4px 0 0 0; font-size: 11px; font-weight: 500; color: #475569;">
                  <strong>Type:</strong> ${f.type} &middot; <strong>Beds:</strong> ${f.beds_total}
                </p>
                <div style="margin-top: 6px; font-size: 10px; color: #64748b;">
                  Contact: ${f.contact || 'N/A'}
                </div>
              </div>
            `);
        });
      });
  }, [leafletLoaded, L]);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden glass border border-white/10 flex items-center justify-center">
      {!leafletLoaded ? (
        <div className="text-sm text-[var(--text-secondary)] flex flex-col items-center gap-2">
          <div className="w-5 h-5 rounded-full border-2 border-[var(--accent-primary)] border-t-transparent animate-spin" />
          <span>Setting up district mapping layers...</span>
        </div>
      ) : (
        <div id={mapContainerId} className="w-full h-full z-0" />
      )}
    </div>
  );
}
