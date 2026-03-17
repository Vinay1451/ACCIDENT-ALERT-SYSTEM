"use client";

import Lottie from "lottie-react";
import antennaAnimation from "../../../public/antenna.json";

interface ConnectionPanelProps {
  status: string;
}

export default function ConnectionPanel({ status }: ConnectionPanelProps) {
  const isListening = status === "Listening" || status === "Connected";
  
  return (
    <div className="bg-gray-800 text-white rounded-xl shadow-lg p-4 border border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
          </svg>
          <h3 className="text-sm font-bold">AWS IoT Connection</h3>
        </div>
        {isListening && (
          <div className="w-8 h-8">
            <Lottie animationData={antennaAnimation} loop={true} />
          </div>
        )}
      </div>
      <div className="space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-gray-400">REGION</span>
          <span className="font-mono">us-east-1</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">TOPIC</span>
          <span className="font-mono">lora/telemetry</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">PROTOCOL</span>
          <span className="font-mono">MQTT/WSS</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-gray-400">STATUS</span>
          <div className="flex items-center gap-2">
            {isListening && <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>}
            <span className={`font-mono ${isListening ? 'text-green-400' : 'text-yellow-400'}`}>
              {status}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
