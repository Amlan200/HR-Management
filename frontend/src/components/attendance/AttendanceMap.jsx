import React, { useEffect, useRef } from 'react';

export default function AttendanceMap({ employeeLat, employeeLng, officeLat, officeLng, radius = 500 }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    if (!employeeLat || !officeLat) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Dynamically import leaflet to avoid SSR issues
    import('leaflet').then(L => {
      const Lm = L.default || L;

      // Fix default icon path issue with Vite
      delete Lm.Icon.Default.prototype._getIconUrl;
      Lm.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const map = Lm.map(mapRef.current, { zoomControl: true, scrollWheelZoom: false });
      Lm.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
      }).addTo(map);

      // Employee marker
      const empIcon = Lm.divIcon({
        html: `<div style="background:#3b82f6;width:14px;height:14px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>`,
        iconSize: [14, 14], iconAnchor: [7, 7], className: ''
      });
      Lm.marker([employeeLat, employeeLng], { icon: empIcon })
        .addTo(map)
        .bindPopup('<b>Your Location</b>')
        .openPopup();

      // Office marker + circle
      const officeIcon = Lm.divIcon({
        html: `<div style="background:#1e40af;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>`,
        iconSize: [16, 16], iconAnchor: [8, 8], className: ''
      });
      Lm.marker([officeLat, officeLng], { icon: officeIcon })
        .addTo(map)
        .bindPopup('<b>Office Location</b>');

      Lm.circle([officeLat, officeLng], {
        radius, color: '#3b82f6', fillColor: '#3b82f6',
        fillOpacity: 0.1, weight: 2, dashArray: '6,4'
      }).addTo(map);

      const bounds = Lm.latLngBounds(
        [employeeLat, employeeLng], [officeLat, officeLng]
      ).pad(0.3);
      map.fitBounds(bounds);

      mapInstanceRef.current = map;
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [employeeLat, employeeLng, officeLat, officeLng, radius]);

  return (
    <div
      ref={mapRef}
      style={{ height: '220px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid #1e293b' }}
    />
  );
}
