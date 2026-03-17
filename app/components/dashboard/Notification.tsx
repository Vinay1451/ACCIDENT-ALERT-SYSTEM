"use client";

import { useEffect, useState } from "react";
import { AlertData } from "./types";

interface NotificationProps {
  data: AlertData;
  onClose: () => void;
}

export default function Notification({ data, onClose }: NotificationProps) {
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    // Play alert sound
    const playSound = () => {
      try {
        const audio = new Audio("/samsung_pay.mp3");
        audio.volume = 0.7;
        audio.play().catch(err => {
          console.log("Sound autoplay blocked:", err);
        });
      } catch (err) {
        console.log("Audio error:", err);
      }
    };

    playSound();

    // Auto-close after 5 seconds
    const closeTimer = setTimeout(() => {
      setIsClosing(true);
    }, 4700);

    // Actually close after animation completes
    const removeTimer = setTimeout(() => {
      onClose();
    }, 5000);

    return () => {
      clearTimeout(closeTimer);
      clearTimeout(removeTimer);
    };
  }, [onClose]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, 300);
  };

  return (
    <div className={`fixed top-4 right-4 z-50 max-w-md ${isClosing ? 'animate-slide-out' : 'animate-slide-in'}`}>
      <div className="bg-gradient-to-br from-red-600 via-red-700 to-red-800 text-white rounded-2xl shadow-2xl p-6 border-2 border-red-400 backdrop-blur-sm">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-white rounded-full animate-ping opacity-75"></div>
              <div className="relative w-14 h-14 bg-white rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
            <div>
              <h3 className="text-2xl font-bold tracking-tight">ACCIDENT ALERT</h3>
              <p className="text-sm text-red-100 font-medium">New incident detected</p>
            </div>
          </div>
          <button onClick={handleClose} className="text-white hover:text-red-200 text-3xl font-bold leading-none transition-colors">×</button>
        </div>
        
        <div className="space-y-2 bg-black/20 rounded-xl p-4 backdrop-blur-sm border border-white/10">
          <p className="text-sm font-semibold flex items-center gap-2">
            <span className="text-red-200">Vehicle:</span> 
            <span className="font-mono">{data.vehicleNo}</span>
          </p>
          {data.impactG && (
            <p className="text-sm font-semibold flex items-center gap-2">
              <span className="text-red-200">Impact:</span> 
              <span className="font-mono">{data.impactG}G</span>
            </p>
          )}
          <p className="text-sm font-semibold flex items-center gap-2">
            <span className="text-red-200">Coordinates:</span> 
            <span className="font-mono text-xs">📍 {data.latitude.toFixed(6)}, {data.longitude.toFixed(6)}</span>
          </p>
          <p className="text-xs font-mono text-red-200">
            ID: {data.alertId}
          </p>
        </div>
        
        <div className="mt-4 flex gap-2">
          <button className="flex-1 bg-white text-red-600 font-bold py-2.5 px-4 rounded-xl hover:bg-red-50 transition-all shadow-lg hover:shadow-xl transform hover:scale-105">
            View Details
          </button>
          <button onClick={handleClose} className="flex-1 bg-red-900/50 text-white font-bold py-2.5 px-4 rounded-xl hover:bg-red-900 transition-all border border-white/20">
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
