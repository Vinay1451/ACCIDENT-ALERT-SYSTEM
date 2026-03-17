"use client";

import { useEffect, useRef, useState } from "react";
import { AlertData } from "./types";

interface LiveMapProps {
  data: AlertData | null;
}

export default function LiveMap({ data }: LiveMapProps) {
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [isClient, setIsClient] = useState(false);
  const [address, setAddress] = useState<string>("");
  const [isLoadingAddress, setIsLoadingAddress] = useState<boolean>(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [userLocation, setUserLocation] = useState<{lat: number, lon: number} | null>(null);
  const [userLocationName, setUserLocationName] = useState<string>("Getting location...");
  const [hasAnimatedToUser, setHasAnimatedToUser] = useState(false);
  const [lastAlertId, setLastAlertId] = useState<string | null>(null);
  const [isUserInteracting, setIsUserInteracting] = useState(false);

  // Client-side init + geolocation
  useEffect(() => {
    setIsClient(true);

    if (typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined') {
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        (DeviceOrientationEvent as any).requestPermission()
          .then((state: string) => {
            if (state === 'granted') window.addEventListener('deviceorientation', () => {});
          })
          .catch(console.error);
      }
    }

    if (!navigator.geolocation) {
      setUserLocation(null);
      setUserLocationName('Geolocation Not Supported by Browser');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        setUserLocation({ lat, lon });

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1&accept-language=en`,
            { headers: { 'User-Agent': 'ESP32AccidentAlertApp' } }
          );
          const result = await res.json();
          if (result.address) {
            const a = result.address;
            const parts = [];
            if (a.neighbourhood) parts.push(a.neighbourhood);
            else if (a.suburb) parts.push(a.suburb);
            else if (a.village) parts.push(a.village);
            if (a.city) parts.push(a.city);
            else if (a.town) parts.push(a.town);
            if (a.state) parts.push(a.state);
            if (a.country) parts.push(a.country);
            setUserLocationName(parts.length > 0 ? parts.join(', ') : `${lat.toFixed(6)}, ${lon.toFixed(6)}`);
          } else {
            setUserLocationName(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
          }
        } catch {
          setUserLocationName(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
        }
      },
      (error: GeolocationPositionError) => {
        console.error('Geolocation error:', error.code, error.message);
        setUserLocation(null);
        setUserLocationName('Location Access Denied - Please enable location permission');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Reverse geocode alert location
  useEffect(() => {
    if (!data) { setAddress(""); setIsLoadingAddress(false); return; }
    setAddress(""); setIsLoadingAddress(true);

    const geocode = async () => {
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${data.latitude}&lon=${data.longitude}&zoom=18&addressdetails=1&accept-language=en`,
          { signal: controller.signal, headers: { 'User-Agent': 'ESP32AccidentAlertApp' } }
        );
        clearTimeout(tid);
        const result = await res.json();
        if (result.address) {
          const a = result.address;
          const parts = [];
          if (a.neighbourhood) parts.push(a.neighbourhood);
          else if (a.suburb) parts.push(a.suburb);
          else if (a.village) parts.push(a.village);
          else if (a.road) parts.push(a.road);
          if (a.city) parts.push(a.city);
          else if (a.town) parts.push(a.town);
          else if (a.county) parts.push(a.county);
          if (a.state) parts.push(a.state);
          if (a.country) parts.push(a.country);
          setAddress(parts.length > 0 ? parts.join(', ') : `${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`);
        } else {
          setAddress(`${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`);
        }
      } catch {
        setAddress(`${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`);
      } finally {
        setIsLoadingAddress(false);
      }
    };
    geocode();
  }, [data]);

  // Main map effect
  useEffect(() => {
    if (!isClient || !mapContainerRef.current) return;

    const initMap = async () => {
      const L = (await import("leaflet")).default;

      if (!mapRef.current) {
        const lat = userLocation ? userLocation.lat : 20;
        const lon = userLocation ? userLocation.lon : 0;

        mapRef.current = L.map(mapContainerRef.current!, {
          zoomAnimation: true,
          fadeAnimation: true,
          markerZoomAnimation: true,
        }).setView([lat, lon], 2);

        mapRef.current.on('dragstart', () => setIsUserInteracting(true));
        mapRef.current.on('zoomstart', () => setIsUserInteracting(true));

        L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
          attribution: '&copy; Google',
          maxZoom: 22,
          keepBuffer: 4,
          updateWhenIdle: false,
          updateWhenZooming: true,
        }).addTo(mapRef.current);

        if (userLocation) {
          const userIcon = L.divIcon({
            className: "custom-marker",
            html: `<div style="position:relative;width:60px;height:70px;">
              <style>
                @keyframes pulse-ring{0%{transform:scale(0.3);opacity:1}100%{transform:scale(1.5);opacity:0}}
                @keyframes bounce-pin{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
              </style>
              <div style="position:absolute;top:50%;left:50%;width:45px;height:45px;margin:-22.5px 0 0 -22.5px;border:3px solid #10b981;border-radius:50%;animation:pulse-ring 2s ease-out infinite;"></div>
              <div style="position:absolute;top:50%;left:50%;width:45px;height:45px;margin:-22.5px 0 0 -22.5px;border:3px solid #10b981;border-radius:50%;animation:pulse-ring 2s ease-out infinite 0.7s;"></div>
              <svg width="36" height="45" viewBox="0 0 36 45" fill="none" xmlns="http://www.w3.org/2000/svg"
                style="position:absolute;top:12px;left:12px;animation:bounce-pin 2s ease-in-out infinite;filter:drop-shadow(0 0 8px rgba(239,68,68,1))">
                <path d="M18 0C11.373 0 6 5.373 6 12c0 9 12 33 12 33s12-24 12-33c0-6.627-5.373-12-12-12z" fill="#ef4444" stroke="#991b1b" stroke-width="1"/>
                <circle cx="18" cy="12" r="6" fill="white"/>
                <circle cx="18" cy="12" r="4" fill="#ef4444"/>
              </svg>
            </div>`,
            iconSize: [50, 60],
            iconAnchor: [25, 50],
            popupAnchor: [0, -50],
          });

          userMarkerRef.current = L.marker([userLocation.lat, userLocation.lon], { icon: userIcon })
            .addTo(mapRef.current)
            .bindPopup(`<div style="font-family:system-ui;min-width:200px;">
              <div style="font-weight:bold;font-size:14px;color:#3b82f6;margin-bottom:8px;">📍 Your Location</div>
              <div style="font-size:12px;">${userLocationName}</div>
              <div style="font-size:11px;color:#666;font-family:monospace;">${userLocation.lat.toFixed(8)}, ${userLocation.lon.toFixed(8)}</div>
            </div>`);

          if (!hasAnimatedToUser) {
            setIsAnimating(true);
            setHasAnimatedToUser(true);
            mapRef.current.flyTo([userLocation.lat, userLocation.lon], 17, {
              duration: 2.5,
              easeLinearity: 0.15,
            });
            setTimeout(() => setIsAnimating(false), 2600);
          }
        }
      } else if (userLocation && userMarkerRef.current) {
        userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lon]);
        userMarkerRef.current.setPopupContent(`<div style="font-family:system-ui;min-width:200px;">
          <div style="font-weight:bold;font-size:14px;color:#3b82f6;margin-bottom:8px;">📍 Your Location</div>
          <div style="font-size:12px;">${userLocationName}</div>
          <div style="font-size:11px;color:#666;font-family:monospace;">${userLocation.lat.toFixed(8)}, ${userLocation.lon.toFixed(8)}</div>
        </div>`);
        if (!data && !isUserInteracting && !hasAnimatedToUser) {
          mapRef.current.setView([userLocation.lat, userLocation.lon], 15, { animate: true });
          setHasAnimatedToUser(true);
        }
      }

      // New alert
      if (data && data.alertId !== lastAlertId) {
        setLastAlertId(data.alertId);
        setIsUserInteracting(false);
        setHasAnimatedToUser(false);

        const alertIcon = L.divIcon({
          className: "custom-marker",
          html: `<div style="position:relative;">
            <div style="position:absolute;top:-40px;left:-20px;width:40px;height:40px;background:#dc2626;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 4px 6px rgba(0,0,0,0.3);animation:bounce 1s ease-in-out;"></div>
            <div style="position:absolute;top:-30px;left:-10px;width:20px;height:20px;background:white;border-radius:50%;z-index:1;"></div>
          </div>`,
          iconSize: [40, 40],
          iconAnchor: [20, 40],
        });

        if (markerRef.current) markerRef.current.remove();

        const popupContent = `<div style="font-family:system-ui;min-width:220px;">
          <div style="font-weight:bold;font-size:14px;color:#dc2626;margin-bottom:8px;">🚨 ${data.status || 'Accident Alert'}</div>
          <div style="font-size:12px;margin-bottom:4px;"><strong>Vehicle:</strong> ${data.vehicleNo}</div>
          ${data.impactG ? `<div style="font-size:12px;margin-bottom:4px;color:#dc2626;font-weight:bold;"><strong>Impact:</strong> ${data.impactG}G</div>` : ''}
          <div style="font-size:12px;margin-bottom:4px;"><strong>Location:</strong> ${address || `${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`}</div>
          <div style="font-size:11px;color:#666;font-family:monospace;">📍 ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}</div>
          ${data.receivedAt ? `<div style="font-size:10px;color:#999;margin-top:6px;padding-top:6px;border-top:1px solid #eee;">Received: ${data.receivedAt}</div>` : ''}
        </div>`;

        markerRef.current = L.marker([data.latitude, data.longitude], { icon: alertIcon })
          .addTo(mapRef.current)
          .bindPopup(popupContent)
          .openPopup();

        setIsAnimating(true);
        mapRef.current.flyTo([data.latitude, data.longitude], 17, {
          duration: 2.5,
          easeLinearity: 0.15,
        });
        setTimeout(() => setIsAnimating(false), 2600);

      } else if (data && data.alertId === lastAlertId && markerRef.current) {
        markerRef.current.setPopupContent(`<div style="font-family:system-ui;min-width:220px;">
          <div style="font-weight:bold;font-size:14px;color:#dc2626;margin-bottom:8px;">🚨 ${data.status || 'Accident Alert'}</div>
          <div style="font-size:12px;margin-bottom:4px;"><strong>Vehicle:</strong> ${data.vehicleNo}</div>
          ${data.impactG ? `<div style="font-size:12px;margin-bottom:4px;color:#dc2626;font-weight:bold;"><strong>Impact:</strong> ${data.impactG}G</div>` : ''}
          <div style="font-size:12px;margin-bottom:4px;"><strong>Location:</strong> ${address || `${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`}</div>
          <div style="font-size:11px;color:#666;font-family:monospace;">📍 ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}</div>
          ${data.receivedAt ? `<div style="font-size:10px;color:#999;margin-top:6px;padding-top:6px;border-top:1px solid #eee;">Received: ${data.receivedAt}</div>` : ''}
        </div>`);
      }
    };

    initMap();
  }, [isClient, userLocation, data, address, isLoadingAddress, userLocationName, lastAlertId]);

  // Fullscreen map effect
  useEffect(() => {
    if (!isFullScreen || !isClient || !data) return;

    const initFullScreenMap = async () => {
      const L = (await import("leaflet")).default;
      const container = document.getElementById('fullscreen-map');
      if (!container) return;

      const fullScreenMap = L.map(container, {
        zoomAnimation: true,
        fadeAnimation: true,
        markerZoomAnimation: true,
      }).setView([data.latitude, data.longitude], 3);

      L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        attribution: '&copy; Google',
        maxZoom: 22,
        keepBuffer: 4,
        updateWhenIdle: false,
        updateWhenZooming: true,
      }).addTo(fullScreenMap);

      const alertIcon = L.divIcon({
        className: "custom-marker",
        html: `<div style="position:relative;">
          <div style="position:absolute;top:-50px;left:-25px;width:50px;height:50px;background:#dc2626;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:4px solid white;box-shadow:0 6px 12px rgba(0,0,0,0.4);"></div>
          <div style="position:absolute;top:-37px;left:-12px;width:24px;height:24px;background:white;border-radius:50%;z-index:1;"></div>
        </div>`,
        iconSize: [50, 50],
        iconAnchor: [25, 50],
      });

      L.marker([data.latitude, data.longitude], { icon: alertIcon })
        .addTo(fullScreenMap)
        .bindPopup(`<div style="font-family:system-ui;min-width:280px;">
          <div style="font-weight:bold;font-size:18px;color:#dc2626;margin-bottom:10px;">🚨 ${data.status || 'Accident Alert'}</div>
          <div style="font-size:14px;margin-bottom:6px;"><strong>Vehicle:</strong> ${data.vehicleNo}</div>
          ${data.impactG ? `<div style="font-size:14px;margin-bottom:6px;color:#dc2626;font-weight:bold;"><strong>Impact:</strong> ${data.impactG}G</div>` : ''}
          <div style="font-size:14px;margin-bottom:6px;"><strong>Location:</strong> ${address || ''}</div>
          <div style="font-size:13px;color:#666;font-family:monospace;">📍 ${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}</div>
          ${data.receivedAt ? `<div style="font-size:12px;color:#999;margin-top:8px;padding-top:8px;border-top:1px solid #eee;">Received: ${data.receivedAt}</div>` : ''}
        </div>`)
        .openPopup();

      setIsAnimating(true);
      fullScreenMap.flyTo([data.latitude, data.longitude], 17, {
        duration: 2.5,
        easeLinearity: 0.15,
      });
      setTimeout(() => setIsAnimating(false), 2600);

      return () => { fullScreenMap.remove(); };
    };

    initFullScreenMap();
  }, [isFullScreen, isClient, data, address]);

  if (!userLocation) {
    return (
      <div className="bg-white rounded-xl shadow-lg border border-red-200 overflow-hidden">
        <div className="flex items-center gap-2 p-4 bg-gradient-to-r from-red-600 to-red-700 text-white">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <h3 className="text-sm font-bold">Location Access Required</h3>
        </div>
        <div className="p-8 text-center">
          <svg className="w-16 h-16 text-red-300 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
          <p className="text-sm text-red-600 font-bold mb-2">{userLocationName}</p>
          <p className="text-xs text-gray-500 mb-4">Please enable location access in your browser to use the map</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 transition-colors">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-xl shadow-lg border border-gray-200">
        <div className="flex items-center gap-2 p-4 bg-gradient-to-r from-slate-700 to-blue-800 text-white rounded-t-xl">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
          <h3 className="text-sm font-bold">Live Location Tracking</h3>
          <span className="ml-auto px-2 py-0.5 bg-white/20 text-white rounded-full text-xs font-semibold border border-white/30">
            {data ? "Alert Active" : "Monitoring"}
          </span>
          <button
            onClick={() => { if (mapRef.current && userLocation) mapRef.current.flyTo([userLocation.lat, userLocation.lon], 17, { duration: 1, easeLinearity: 0.25 }); }}
            className="ml-2 p-2 hover:bg-white/20 rounded-lg transition-colors"
            title="Recenter on Your Location"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <button onClick={() => setIsFullScreen(true)} className="ml-2 p-2 hover:bg-white/20 rounded-lg transition-colors" title="Full Screen">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
        </div>
        <div className="relative">
          <div ref={mapContainerRef} className="w-full h-96" style={{ background: "#e8e8e8" }} />
          {isAnimating && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
              <div className="bg-white px-6 py-3 rounded-full shadow-lg flex items-center gap-3">
                <svg className="w-8 h-8 text-red-600 animate-spin" style={{ animationDuration: '3s' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" strokeWidth="2" />
                  <path strokeWidth="2" d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span className="text-sm font-semibold text-gray-700">🌍 Locating...</span>
              </div>
            </div>
          )}
        </div>
        <div className="p-3 bg-gray-50 border-t border-gray-200 rounded-b-xl">
          {data ? (
            <>
              <p className="text-xs text-gray-600">
                <span className="font-semibold">🚨 Alert Location:</span>{' '}
                {isLoadingAddress ? (
                  <span className="inline-flex items-center gap-2 px-3 py-1 bg-purple-100 rounded-lg">
                    <span className="inline-block w-3 h-3 border-2 border-purple-600 border-t-transparent rounded-full animate-spin"></span>
                    <span className="text-xs font-bold italic text-purple-700">Reverse Geocoding...</span>
                  </span>
                ) : (address || "Unknown")}
              </p>
              <p className="text-xs text-gray-500 font-mono mt-1">Coordinates: {data.latitude.toFixed(6)}, {data.longitude.toFixed(6)}</p>
              {data.impactG && <p className="text-xs text-red-600 font-bold mt-1">⚠️ Impact Force: {data.impactG}G</p>}
            </>
          ) : (
            <>
              <p className="text-xs text-gray-600"><span className="font-semibold">📍 Your Location:</span> {userLocationName}</p>
              <p className="text-xs text-gray-500 mt-1 font-mono">{userLocation.lat.toFixed(8)}, {userLocation.lon.toFixed(8)}</p>
            </>
          )}
        </div>
      </div>

      {/* Full Screen Modal */}
      {isFullScreen && data && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between p-4 bg-gradient-to-r from-slate-700 to-blue-800 text-white shadow-lg">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
              <div>
                <h3 className="text-lg font-bold">Live Location Tracking - Full Screen</h3>
                <p className="text-xs text-slate-200">{address || 'Locating...'}</p>
              </div>
            </div>
            <button onClick={() => setIsFullScreen(false)} className="p-2 hover:bg-white/20 rounded-lg transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="flex-1 relative">
            <div id="fullscreen-map" className="w-full h-full" style={{ background: "#e8e8e8" }} />
            {isAnimating && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
                <div className="bg-white px-8 py-4 rounded-full shadow-lg flex items-center gap-4">
                  <svg className="w-10 h-10 text-red-600 animate-spin" style={{ animationDuration: '3s' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" strokeWidth="2" />
                    <path strokeWidth="2" d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                  <span className="text-lg font-semibold text-gray-700">🌍 Locating...</span>
                </div>
              </div>
            )}
          </div>
          <div className="p-4 bg-gray-900 text-white border-t border-gray-700">
            <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
              <div><p className="text-xs text-gray-400 mb-1">Vehicle</p><p className="text-sm font-bold">{data.vehicleNo}</p></div>
              <div><p className="text-xs text-gray-400 mb-1">Coordinates</p><p className="text-sm font-mono">{data.latitude.toFixed(6)}, {data.longitude.toFixed(6)}</p></div>
              {data.impactG && <div><p className="text-xs text-gray-400 mb-1">Impact Force</p><p className="text-sm font-bold text-red-400">⚠️ {data.impactG}G</p></div>}
              <div><p className="text-xs text-gray-400 mb-1">Status</p><p className="text-sm font-bold text-red-400">{data.status || 'CRASH'}</p></div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
