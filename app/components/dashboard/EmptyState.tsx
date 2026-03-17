"use client";

import Lottie from "lottie-react";
import towerAnimation from "../../../public/tower-signal (1).json";

export default function EmptyState() {
  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 border-2 border-dashed border-gray-300">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">No Active Alerts</h2>
      <div className="text-center py-12">
        {/* Animated Tower */}
        <div className="relative inline-block mb-6">
          <div className="w-48 h-48 mx-auto">
            <Lottie animationData={towerAnimation} loop={true} />
          </div>
        </div>
        
        <p className="text-2xl font-bold text-gray-700 mb-2">Waiting for ESP32 Data...</p>
        <p className="text-sm text-gray-500 mb-6">Dashboard is connected and ready to receive alerts</p>
        
        <div className="inline-flex items-center gap-3 bg-gradient-to-r from-blue-50 to-blue-100 px-6 py-3 rounded-full border border-blue-200">
          <div className="flex gap-1">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
          </div>
          <span className="text-sm font-bold text-blue-700">Listening for new alerts</span>
        </div>
        
        <div className="mt-8 grid grid-cols-3 gap-4 max-w-md mx-auto">
          <div className="bg-green-50 rounded-xl p-4 border border-green-200 shadow-sm">
            <svg className="w-8 h-8 text-green-600 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <p className="text-xs font-semibold text-green-700">Connected</p>
            <p className="text-xs text-green-600">AWS IoT Core</p>
          </div>
          <div className="bg-blue-50 rounded-xl p-4 border border-blue-200 shadow-sm">
            <svg className="w-8 h-8 text-blue-600 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
            <p className="text-xs font-semibold text-blue-700">Subscribed</p>
            <p className="text-xs text-blue-600">lora/telemetry</p>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 border border-purple-200 shadow-sm">
            <svg className="w-8 h-8 text-purple-600 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
            <p className="text-xs font-semibold text-purple-700">Ready</p>
            <p className="text-xs text-purple-600">New alerts only</p>
          </div>
        </div>
      </div>
    </div>
  );
}
