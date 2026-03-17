"use client";

import { useState, useEffect } from "react";
import { AlertData } from "./types";

interface AlertCardProps {
  data: AlertData;
}

export default function AlertCard({ data }: AlertCardProps) {
  const [address, setAddress] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fetch EXACT address from coordinates
  useEffect(() => {
    setIsLoading(true);
    const getAddress = async () => {
      try {
        // Add timeout for faster response
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
        
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${data.latitude}&lon=${data.longitude}&zoom=18&addressdetails=1&accept-language=en`,
          { 
            signal: controller.signal,
            headers: { 'User-Agent': 'ESP32AccidentAlertApp' }
          }
        );
        clearTimeout(timeoutId);
        
        const result = await response.json();
        
        console.log('📍 AlertCard Geocoding result:', result);
        
        // Build simple, accurate location name
        if (result.address) {
          const addr = result.address;
          const parts = [];
          
          // Priority 1: Locality/Neighborhood (most specific area name)
          if (addr.neighbourhood) {
            parts.push(addr.neighbourhood);
          } else if (addr.suburb) {
            parts.push(addr.suburb);
          } else if (addr.village) {
            parts.push(addr.village);
          } else if (addr.hamlet) {
            parts.push(addr.hamlet);
          } else if (addr.road) {
            parts.push(addr.road);
          }
          
          // Priority 2: City/Town (main location)
          if (addr.city) {
            parts.push(addr.city);
          } else if (addr.town) {
            parts.push(addr.town);
          } else if (addr.municipality) {
            parts.push(addr.municipality);
          } else if (addr.county) {
            parts.push(addr.county);
          }
          
          // Priority 3: State
          if (addr.state) {
            parts.push(addr.state);
          }
          
          // Priority 4: Country
          if (addr.country) {
            parts.push(addr.country);
          }
          
          const locationName = parts.length > 0 ? parts.join(', ') : `${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`;
          setAddress(locationName);
          setIsLoading(false);
          console.log('✅ AlertCard Location:', locationName);
        } else {
          setAddress(`${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`);
          setIsLoading(false);
          console.log('⚠️ No address found, using coordinates');
        }
      } catch (error: any) {
        if (error.name === 'AbortError') {
          console.error("❌ AlertCard Geocoding timeout");
        } else {
          console.error("❌ AlertCard Geocoding error:", error);
        }
        setAddress(`${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`);
        setIsLoading(false);
      }
    };
    
    getAddress();
  }, [data]);

  const handleMarkResolved = () => {
    try {
      const audio = new Audio("/done.mp3");
      audio.volume = 0.7;
      audio.play().catch(err => {
        console.log("Sound play failed:", err);
      });
    } catch (err) {
      console.log("Audio error:", err);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-red-200 overflow-hidden">
      {/* Header with gradient */}
      <div className="bg-linear-to-r from-red-600 to-red-700 p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-white rounded-full animate-ping opacity-75"></div>
              <div className="relative w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
            <div>
              <h2 className="text-lg font-bold">Active Alert</h2>
              <p className="text-xs text-red-100">{data.status}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        <div className="bg-gradient-to-br from-red-50 to-red-100 border-l-4 border-red-500 rounded-lg p-3 shadow-sm">
          <p className="text-xs text-red-600 font-bold mb-1">Alert ID</p>
          <p className="text-sm font-bold text-red-700 font-mono truncate">{data.alertId}</p>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-l-4 border-blue-500 rounded-lg p-3 shadow-sm">
          <p className="text-xs text-blue-600 font-bold mb-1">Vehicle Number</p>
          <p className="text-sm font-bold text-blue-700 font-mono truncate">{data.vehicleNo}</p>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 border-l-4 border-purple-500 rounded-lg p-3 shadow-sm">
          <div className="flex items-start gap-2">
            <svg className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
            </svg>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-purple-600 font-bold mb-1">Location</p>
              {isLoading ? (
                <div className="flex items-center gap-2 p-2 bg-purple-100 rounded-lg animate-pulse">
                  <div className="w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-sm font-bold text-purple-700 italic">Reverse Geocoding...</p>
                </div>
              ) : (
                <div className="animate-fade-in">
                  <p className="text-xs font-bold text-purple-800 leading-relaxed">{address}</p>
                  <p className="text-xs text-purple-600 mt-1 font-mono truncate">
                    📍 {data.latitude.toFixed(6)}, {data.longitude.toFixed(6)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {data.impactG && (
          <div className="bg-gradient-to-br from-red-50 to-red-100 border-l-4 border-red-600 rounded-lg p-3 shadow-sm animate-pulse">
            <div className="flex items-start gap-2">
              <svg className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div className="flex-1">
                <p className="text-xs text-red-700 font-bold mb-1">Impact Force</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-2xl font-black text-red-700 font-mono">{data.impactG}</p>
                  <span className="text-lg font-bold text-red-600">G</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-3 border-t border-gray-200">
          <button className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-bold py-2.5 px-4 rounded-lg transition-all shadow-md hover:shadow-lg transform hover:scale-105">
            <div className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
              </svg>
              <span className="text-sm">Dispatch Emergency</span>
            </div>
          </button>
          <button onClick={handleMarkResolved} className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold py-2.5 px-4 rounded-lg transition-all shadow-md hover:shadow-lg transform hover:scale-105">
            <div className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span className="text-sm">Mark Resolved</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
