"use client";

import { useEffect, useState } from "react";
import { Amplify } from "aws-amplify";
import { PubSub } from "@aws-amplify/pubsub";
import { fetchAuthSession } from "aws-amplify/auth";
import Lottie from "lottie-react";
import antennaAnimation from "../public/antenna.json";
import { AlertData } from "./components/dashboard/types";
import Notification from "./components/dashboard/Notification";
import StatsCard from "./components/dashboard/StatsCard";
import AlertCard from "./components/dashboard/AlertCard";
import SystemLogs from "./components/dashboard/SystemLogs";
import ConnectionPanel from "./components/dashboard/ConnectionPanel";
import EmptyState from "./components/dashboard/EmptyState";
import LiveMap from "./components/dashboard/LiveMap";

Amplify.configure({
  Auth: {
    Cognito: {
      identityPoolId: "us-east-1:fe79ce95-5d76-438f-8518-3ce2745fd052",
      allowGuestAccess: true
    }
  }
}, { ssr: false });

export default function Home() {
  const [currentAlert, setCurrentAlert] = useState<AlertData | null>(null);
  const [allAlerts, setAllAlerts] = useState<AlertData[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<string>("Connecting...");
  const [messages, setMessages] = useState<string[]>([]);
  const [showNotification, setShowNotification] = useState(false);
  const [totalAlertCount, setTotalAlertCount] = useState<number>(0); // Total count of all alerts received
  const [activeTab, setActiveTab] = useState<"realtime" | "analytics" | "history">("realtime");
  const [weather, setWeather] = useState<{temp: number, condition: string, humidity: number, windSpeed: number, location: string} | null>(null);

  // Clear any stored data on mount
  useEffect(() => {
    // Clear session storage on mount
    sessionStorage.clear();
    setTotalAlertCount(0);
  }, []);

  // Fetch real-time weather based on user's GPS location
  useEffect(() => {
    const fetchWeather = () => {
      if (!navigator.geolocation) {
        console.log('⚠️ Geolocation not supported');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          
          console.log('═══════════════════════════════════════');
          console.log('🌤️ FETCHING WEATHER FOR EXACT LOCATION:');
          console.log('   Latitude:', lat);
          console.log('   Longitude:', lon);
          console.log('   Accuracy:', position.coords.accuracy, 'meters');
          console.log('═══════════════════════════════════════');
          
          // Fetch weather data
          fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`
          )
            .then(response => response.json())
            .then(data => {
              // Use Nominatim for location (reliable and free)
              return fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1&accept-language=en`,
                { headers: { 'User-Agent': 'ESP32AccidentAlertApp' } }
              )
                .then(response => response.json())
                .then(nominatimData => {
                  console.log('🗺️ Nominatim location data:', nominatimData);
                  
                  let locationName = 'Unknown Location';
                  
                  if (nominatimData.address) {
                    const addr = nominatimData.address;
                    locationName = addr.city || addr.town || addr.village || addr.county || addr.state || addr.country || 'Unknown Location';
                  }
                  
                  console.log('📍 Weather location (FINAL):', locationName);
                  
                  return { locationName, weatherData: data };
                })
                .then(({ locationName, weatherData }) => {
                  // Weather code to condition mapping
                  const weatherConditions: {[key: number]: string} = {
                    0: 'Clear', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Overcast',
                    45: 'Foggy', 48: 'Foggy', 51: 'Light Drizzle', 53: 'Drizzle', 55: 'Heavy Drizzle',
                    61: 'Light Rain', 63: 'Rain', 65: 'Heavy Rain', 71: 'Light Snow', 73: 'Snow', 75: 'Heavy Snow',
                    80: 'Light Showers', 81: 'Showers', 82: 'Heavy Showers', 95: 'Thunderstorm', 96: 'Thunderstorm with Hail'
                  };
                  
                  const condition = weatherConditions[weatherData.current.weather_code] || 'Unknown';
                  
                  setWeather({
                    temp: Math.round(weatherData.current.temperature_2m),
                    condition: condition,
                    humidity: weatherData.current.relative_humidity_2m,
                    windSpeed: Math.round(weatherData.current.wind_speed_10m),
                    location: locationName
                  });
                  
                  console.log('✅ WEATHER DATA RECEIVED:');
                  console.log('   Temperature:', weatherData.current.temperature_2m, '°C');
                  console.log('   Condition:', condition);
                  console.log('   Humidity:', data.current.relative_humidity_2m, '%');
                  console.log('   Wind Speed:', data.current.wind_speed_10m, 'km/h');
                  console.log('   Location:', locationName);
                  console.log('═══════════════════════════════════════');
                });
            })
            .catch(error => {
              console.error('❌ Weather fetch error:', error);
            });
        },
        (error) => {
          console.log('⚠️ Could not get location for weather:', error.message);
        }
      );
    };
    
    fetchWeather();
    // Refresh weather every 10 minutes
    const interval = setInterval(fetchWeather, 600000);
    return () => clearInterval(interval);
  }, []);

  const addLog = (msg: string) => {
    console.log(msg);
    setMessages(prev => [...prev.slice(-20), `${new Date().toLocaleTimeString()}: ${msg}`]);
  };

  useEffect(() => {
    let subscription: any = null;

    const connectPubSub = async () => {
      try {
        addLog("Using stored AWS credentials...");
        setConnectionStatus("Connecting...");

        const pubsub = new PubSub({
          region: "us-east-1",
          endpoint: "wss://a10ndj6af7jzj8-ats.iot.us-east-1.amazonaws.com/mqtt",
        });

        addLog("Subscribing to lora/telemetry...");
        setConnectionStatus("Subscribing...");

        subscription = pubsub.subscribe({ 
          topics: ["lora/telemetry"]
        }).subscribe({
          next: (receivedData: any) => {
            try {
              // Extract topic from Symbol if available
              const topicSymbol = Object.getOwnPropertySymbols(receivedData).find(
                sym => sym.toString() === 'Symbol(topic)'
              );
              const actualTopic = topicSymbol ? receivedData[topicSymbol] : null;
              const currentTime = new Date().toLocaleTimeString();
              const messageReceivedTime = Date.now();
            
            console.log("🔔 NEW MESSAGE:", currentTime, "Topic:", actualTopic, receivedData);
            addLog(`🔔 Message at ${currentTime} from ${actualTopic}`);
            
            // FILTER: Only process lora/telemetry messages
            if (actualTopic !== 'lora/telemetry') {
              console.log(`⛔ Ignoring message from ${actualTopic} - only accepting lora/telemetry`);
              addLog(`⛔ Ignored ${actualTopic} - waiting for lora/telemetry`);
              return;
            }
            
            addLog(`✅ Processing message from lora/telemetry`);

            const receivedTime = new Date().toLocaleString('en-US', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true
            });
            
            console.log("📥 RAW DATA:", JSON.stringify(receivedData, null, 2));
            addLog(`📥 NEW message received!`);
            
            let messageData = receivedData;
            if (receivedData.value) {
              messageData = receivedData.value;
            }
            
            // Get actual topic from Symbol
            const msgTopicSymbol = Object.getOwnPropertySymbols(receivedData).find(
              sym => sym.toString() === 'Symbol(topic)'
            );
            const topicSource = msgTopicSymbol ? receivedData[msgTopicSymbol] : 'unknown';
            
            addLog(`📍 Topic: ${topicSource}`);
            console.log("🔍 STEP 1 - Raw message data:", messageData);
            
            // Parse the message data
            if (typeof messageData === 'string') {
              try {
                messageData = JSON.parse(messageData);
                console.log("🔍 STEP 2 - Parsed JSON:", messageData);
              } catch (e) {
                addLog(`⚠️ Failed to parse JSON: ${e}`);
              }
            }
            
            // Check if message has 'packet' field (AWS IoT format)
            if (messageData.packet && typeof messageData.packet === 'string') {
              try {
                const packetStr = messageData.packet;
                console.log("📦 RAW PACKET FROM ESP32:", packetStr);
                addLog(`📦 Packet: ${packetStr}`);
                
                const parsedData: any = {
                  rssi: messageData.rssi,
                  snr: messageData.snr
                };
                
                // Parse packet string
                const parts = packetStr.split(',');
                console.log("📦 Split parts:", parts);
                
                parts.forEach((part: string) => {
                  const trimmed = part.trim();
                  
                  // Check for key:value pairs
                  if (trimmed.includes(':')) {
                    const [key, value] = trimmed.split(':');
                    const trimmedKey = key.trim();
                    const trimmedValue = value.trim();
                    
                    console.log(`🔍 Parsing: ${trimmedKey} = ${trimmedValue}`);
                    
                    switch(trimmedKey) {
                      case 'ID':
                        parsedData.alertId = trimmedValue;
                        parsedData.vehicleNo = trimmedValue;
                        console.log(`✅ ID from ESP32: ${trimmedValue}`);
                        break;
                      case 'STATUS':
                        parsedData.status = trimmedValue;
                        parsedData.description = trimmedValue === 'CRASH' ? 'Crash Detected' : trimmedValue;
                        console.log(`✅ STATUS from ESP32: ${trimmedValue}`);
                        break;
                      case 'LAT':
                        parsedData.latitude = parseFloat(trimmedValue);
                        console.log(`✅ LATITUDE from ESP32: ${parsedData.latitude}`);
                        break;
                      case 'LON':
                        parsedData.longitude = parseFloat(trimmedValue);
                        console.log(`✅ LONGITUDE from ESP32: ${parsedData.longitude}`);
                        break;
                      case 'IMPACT':
                        const impactValue = trimmedValue.replace('G', '').trim();
                        parsedData.impactG = parseFloat(impactValue);
                        console.log(`✅ IMPACT from ESP32: ${parsedData.impactG}G`);
                        break;
                      case 'AX':
                        parsedData.accelerationX = parseFloat(trimmedValue);
                        break;
                      case 'TRUCK':
                        parsedData.truckAngle = parseFloat(trimmedValue);
                        break;
                    }
                  } else if (trimmed.includes('CRASH') || trimmed.includes('DETECTED')) {
                    // Handle status text
                    parsedData.status = 'CRASH';
                    parsedData.description = 'Crash Detected';
                  }
                });
                
                console.log("🔍 STEP 3 - Parsed packet data:", parsedData);
                
                // CRITICAL CHECK: Must have GPS coordinates from ESP32
                if (!parsedData.latitude || !parsedData.longitude) {
                  console.log(`⏭️ Skipping - no GPS coordinates`);
                  return;
                }
                
                console.log(`✅ GPS COORDINATES FROM ESP32: LAT=${parsedData.latitude}, LON=${parsedData.longitude}`);
                addLog(`📍 GPS from ESP32: ${parsedData.latitude}, ${parsedData.longitude}`);
                
                // Skip cached AWS IoT data silently (no error messages)
                if (parsedData.latitude === 12.971600 && parsedData.longitude === 77.594597) {
                  return; // Silently ignore
                }
                
                // ONLY use data from ESP32 - NO generation
                if (!parsedData.alertId || !parsedData.vehicleNo) {
                  console.log(`⏭️ Skipping - incomplete data from ESP32`);
                  return;
                }
                
                // Set location string from GPS coordinates
                parsedData.location = `${parsedData.latitude.toFixed(6)}, ${parsedData.longitude.toFixed(6)}`;
                
                parsedData.timestamp = Date.now();
                
                messageData = parsedData;
                console.log("✅ FINAL PARSED DATA:", messageData);
                addLog(`📡 Parsed AWS IoT packet format`);
              } catch (e) {
                console.error(`❌ Failed to parse packet:`, e);
                addLog(`⚠️ Failed to parse packet: ${e}`);
                return;
              }
            }
            // Check if it's the comma-separated format (ID:xxx,STATUS:xxx,LAT:xxx,LON:xxx,IMPACT:xxx)
            else if (typeof messageData === 'string' && messageData.includes('ID:') && messageData.includes(',')) {
              try {
                const parsedData: any = {};
                const pairs = messageData.split(',');
                
                pairs.forEach((pair: string) => {
                  const [key, value] = pair.split(':');
                  if (key && value) {
                    const trimmedKey = key.trim();
                    const trimmedValue = value.trim();
                    
                    switch(trimmedKey) {
                      case 'ID':
                        parsedData.alertId = trimmedValue;
                        parsedData.vehicleNo = trimmedValue;
                        break;
                      case 'STATUS':
                        parsedData.status = trimmedValue;
                        parsedData.description = trimmedValue === 'CRASH' ? 'Crash Detected' : trimmedValue;
                        break;
                      case 'LAT':
                        parsedData.latitude = parseFloat(trimmedValue);
                        break;
                      case 'LON':
                        parsedData.longitude = parseFloat(trimmedValue);
                        break;
                      case 'IMPACT':
                        const impactValue = trimmedValue.replace('G', '').trim();
                        parsedData.impactG = parseFloat(impactValue);
                        break;
                    }
                  }
                });
                
                // Set location ONLY from GPS coordinates
                if (parsedData.latitude && parsedData.longitude) {
                  parsedData.location = `${parsedData.latitude.toFixed(6)}, ${parsedData.longitude.toFixed(6)}`;
                } else {
                  addLog(`❌ No GPS coordinates - rejecting`);
                  return;
                }
                parsedData.timestamp = Date.now();
                
                messageData = parsedData;
                addLog(`📡 Parsed crash format: Impact ${parsedData.impactG}G`);
              } catch (e) {
                addLog(`⚠️ Failed to parse crash format: ${e}`);
                return;
              }
            }
            
            // Fix common typos in field names
            if (messageData.vehicleNiao && !messageData.vehicleNo) {
              messageData.vehicleNo = messageData.vehicleNiao;
            }
            
            // CRITICAL CHECK: Must have GPS coordinates
            const hasLatitude = messageData.latitude !== undefined && messageData.latitude !== null && messageData.latitude !== '';
            const hasLongitude = messageData.longitude !== undefined && messageData.longitude !== null && messageData.longitude !== '';
            
            if (!hasLatitude || !hasLongitude) {
              console.log(`⏭️ Skipping - no GPS coordinates`);
              return;
            }
            
            console.log(`✅ GPS VALIDATED: LAT=${messageData.latitude}, LON=${messageData.longitude}`);
            
            // Skip cached AWS IoT data silently (no error messages)
            if (messageData.latitude === 12.971600 && messageData.longitude === 77.594597) {
              return; // Silently ignore
            }
            
            // ONLY use data from ESP32 - NO generation
            if (!messageData.alertId || !messageData.vehicleNo) {
              console.log(`⏭️ Skipping - incomplete data from ESP32`);
              return;
            }
            
            console.log(`✅ AlertId from ESP32: ${messageData.alertId}`);
            console.log(`✅ VehicleNo from ESP32: ${messageData.vehicleNo}`);
            
            // Process all messages - no duplicate blocking
            console.log("═══════════════════════════════════════════════");
            console.log("✅ FINAL DATA TO DISPLAY (ALL FROM ESP32):");
            console.log("═══════════════════════════════════════════════");
            console.log("Alert ID:", messageData.alertId);
            console.log("Vehicle No:", messageData.vehicleNo);
            console.log("Latitude:", messageData.latitude, "(FROM ESP32 GPS)");
            console.log("Longitude:", messageData.longitude, "(FROM ESP32 GPS)");
            console.log("Impact G:", messageData.impactG);
            console.log("Status:", messageData.status);
            console.log("Location String:", messageData.location);
            console.log("═══════════════════════════════════════════════");
            console.log("NOTE: Address will be looked up from OpenStreetMap");
            console.log("      using the GPS coordinates above");
            console.log("═══════════════════════════════════════════════");
            addLog(`✅ Alert from ${topicSource}: ${messageData.alertId}`);
            
            // Increment total alert count
            setTotalAlertCount(prev => prev + 1);
            
            // Add received time to the data
            messageData.receivedAt = receivedTime;
            messageData.sourceTopic = topicSource;
            
            // Add to all alerts history
            setAllAlerts(prev => [messageData, ...prev].slice(0, 10));
            // Set as current alert
            setCurrentAlert(messageData);
            // Show notification - force re-render by toggling
            setShowNotification(false);
            setTimeout(() => {
              setShowNotification(true);
            }, 50);
            setConnectionStatus("Connected");
            
            addLog(`Alert #${totalAlertCount + 1} - ID: ${messageData.alertId} - Vehicle: ${messageData.vehicleNo}`);
            if (messageData.impactG) {
              addLog(`⚠️ CRASH ALERT - Impact: ${messageData.impactG}G`);
            }
            if (messageData.latitude && messageData.longitude) {
              addLog(`📍 Location: ${messageData.latitude}, ${messageData.longitude}`);
            }
            addLog(`Received at: ${receivedTime}`);
            
            // After 5 seconds, go back to Listening mode
            setTimeout(() => {
              setConnectionStatus("Listening");
              addLog("Back to Listening mode");
            }, 5000);
            } catch (error: any) {
              console.error("❌ Error processing message:", error);
              addLog(`❌ Error processing message: ${error.message || 'Unknown error'}`);
              // Don't crash, just log and continue
            }
          },
          error: (error: any) => {
            console.error("❌ Subscription error:", error);
            addLog(`❌ Error: ${error.message || 'Connection issue'}`);
            setConnectionStatus("Error - Reconnecting...");
            
            // Try to reconnect after error
            setTimeout(() => {
              addLog("🔄 Attempting to reconnect...");
              connectPubSub();
            }, 5000);
          }
        });

        addLog("✅ Connected - Listening for fresh data");
        setConnectionStatus("Listening");

      } catch (err: any) {
        addLog(`❌ Failed: ${err.message || 'Network error'}`);
        addLog("🔄 Retrying connection in 5 seconds...");
        setConnectionStatus("Retrying...");
        setTimeout(connectPubSub, 5000);
      }
    };

    connectPubSub();
    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 p-4">
      {showNotification && currentAlert && (
        <Notification data={currentAlert} onClose={() => setShowNotification(false)} />
      )}

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-800 via-slate-900 to-blue-900 rounded-2xl shadow-2xl p-6 mb-4 border border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-400 to-red-500 rounded-full flex items-center justify-center shadow-lg">
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Accident Alert System</h1>
                <p className="text-sm text-slate-300">Real-time Emergency Monitoring</p>
              </div>
            </div>
            <div className="px-5 py-2.5 bg-white/10 backdrop-blur-sm text-white rounded-full text-sm font-semibold flex items-center gap-2 border border-white/20">
              {(connectionStatus === "Listening" || connectionStatus === "Connected") && (
                <div className="w-8 h-8">
                  <Lottie animationData={antennaAnimation} loop={true} />
                </div>
              )}
              <span>{connectionStatus}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <StatsCard icon="" label="TOTAL ALERTS" value={totalAlertCount} color="slate" />
          <StatsCard icon="" label="ACTIVE" value={currentAlert ? 1 : 0} color="emerald" />
          <StatsCard icon="" label="RECENT (Last 10)" value={allAlerts.length} color="blue" />
          
          {/* Weather Card - Only show if weather data available */}
          {weather && (
            <div className="bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl shadow-lg p-4 text-white">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" clipRule="evenodd" />
                  </svg>
                  <span className="text-xs font-semibold opacity-90">WEATHER</span>
                </div>
                <span className="text-3xl font-bold">{weather.temp}°C</span>
              </div>
              <div className="text-sm font-semibold mb-1">{weather.condition}</div>
              <div className="text-xs opacity-90 space-y-1">
                <div>💧 Humidity: {weather.humidity}%</div>
                <div>💨 Wind: {weather.windSpeed} km/h</div>
                <div>📍 {weather.location}</div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 mb-4 overflow-hidden">
          <div className="flex">
            <button
              onClick={() => setActiveTab("realtime")}
              className={`flex-1 px-6 py-4 font-bold text-sm transition-all ${
                activeTab === "realtime"
                  ? "bg-gradient-to-r from-slate-700 to-blue-800 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                </svg>
                Real-time
              </div>
            </button>
            <button
              onClick={() => setActiveTab("analytics")}
              className={`flex-1 px-6 py-4 font-bold text-sm transition-all ${
                activeTab === "analytics"
                  ? "bg-gradient-to-r from-slate-700 to-blue-800 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                </svg>
                Analytics
              </div>
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`flex-1 px-6 py-4 font-bold text-sm transition-all ${
                activeTab === "history"
                  ? "bg-gradient-to-r from-slate-700 to-blue-800 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                History
              </div>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === "realtime" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Main Content - Map First */}
            <div className="lg:col-span-2 space-y-4">
              {/* Live Map - Main Feature */}
              <LiveMap data={currentAlert} />
              
              {/* Alerts Timeline */}
              {allAlerts.length > 0 && (
                <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
                  <div className="flex items-center gap-2 mb-4">
                    <svg className="w-6 h-6 text-slate-700" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <h3 className="text-lg font-bold text-slate-800">Alerts Timeline</h3>
                  </div>
                  <div className="space-y-2">
                  {allAlerts.map((alert, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-4 bg-gradient-to-r from-orange-50 to-red-50 rounded-xl hover:from-orange-100 hover:to-red-100 transition-all border-l-4 border-orange-500 shadow-sm">
                      <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center flex-shrink-0 shadow-md">
                        <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-slate-800">{alert.vehicleNo} - {alert.location}</p>
                        <p className="text-xs text-slate-600 font-mono">{alert.alertId}</p>
                        <p className="text-xs text-blue-600 font-semibold mt-1">From: {alert.sourceTopic || 'unknown'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-orange-600">{alert.receivedAt}</p>
                        <p className="text-xs text-slate-400">Received</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>

            {/* Sidebar - Alert Data */}
            <div className="space-y-4">
              {/* Current Alert Card */}
              {currentAlert ? <AlertCard data={currentAlert} /> : <EmptyState />}
              
              <ConnectionPanel status={connectionStatus} />
              <SystemLogs messages={messages} />
            </div>
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-700 to-blue-800 rounded-xl shadow-lg p-6 text-white">
              <div className="flex items-center gap-3">
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                </svg>
                <div>
                  <h2 className="text-2xl font-bold">Analytics Dashboard</h2>
                  <p className="text-slate-200 text-sm">Real-time accident statistics and insights</p>
                </div>
              </div>
            </div>

            {/* Key Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl shadow-lg p-6 text-white">
                <div className="flex items-center justify-between mb-2">
                  <svg className="w-8 h-8 opacity-80" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                    <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
                  </svg>
                  <span className="text-3xl font-bold">{totalAlertCount}</span>
                </div>
                <p className="text-sm font-semibold opacity-90">Total Incidents</p>
                <p className="text-xs opacity-70 mt-1">All time</p>
              </div>

              <div className="bg-gradient-to-br from-red-500 to-red-700 rounded-xl shadow-lg p-6 text-white">
                <div className="flex items-center justify-between mb-2">
                  <svg className="w-8 h-8 opacity-80" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span className="text-3xl font-bold">{currentAlert ? 1 : 0}</span>
                </div>
                <p className="text-sm font-semibold opacity-90">Active Alerts</p>
                <p className="text-xs opacity-70 mt-1">Requires attention</p>
              </div>

              <div className="bg-gradient-to-br from-green-500 to-green-700 rounded-xl shadow-lg p-6 text-white">
                <div className="flex items-center justify-between mb-2">
                  <svg className="w-8 h-8 opacity-80" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-3xl font-bold">{allAlerts.length}</span>
                </div>
                <p className="text-sm font-semibold opacity-90">Logged Events</p>
                <p className="text-xs opacity-70 mt-1">In session</p>
              </div>

              <div className="bg-gradient-to-br from-purple-500 to-purple-700 rounded-xl shadow-lg p-6 text-white">
                <div className="flex items-center justify-between mb-2">
                  <svg className="w-8 h-8 opacity-80" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                  </svg>
                  <span className="text-3xl font-bold">{allAlerts.length > 0 ? new Date(allAlerts[allAlerts.length - 1].timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '--'}</span>
                </div>
                <p className="text-sm font-semibold opacity-90">Last Incident</p>
                <p className="text-xs opacity-70 mt-1">{allAlerts.length > 0 ? new Date(allAlerts[allAlerts.length - 1].timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'No data'}</p>
              </div>
            </div>

            {/* Charts Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Incidents Over Time */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                  </svg>
                  Incidents Timeline (24 Hours)
                </h3>
                <div className="h-64 flex items-end justify-around gap-1 border-b-2 border-l-2 border-slate-300 pb-2 pl-2">
                  {allAlerts.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <svg className="w-16 h-16 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                        </svg>
                        <p className="text-sm font-semibold">No incidents recorded</p>
                        <p className="text-xs mt-1">Data will appear here when alerts are received</p>
                      </div>
                    </div>
                  ) : (
                    Array.from({ length: 24 }).map((_, i) => {
                      const count = allAlerts.filter(a => new Date(a.timestamp).getHours() === i).length;
                      const maxCount = Math.max(...Array.from({ length: 24 }).map((_, h) => 
                        allAlerts.filter(a => new Date(a.timestamp).getHours() === h).length
                      ), 1);
                      const height = (count / maxCount) * 100;
                      const isCurrentHour = new Date().getHours() === i;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                          {count > 0 && (
                            <div className="text-xs font-bold text-blue-700 opacity-0 group-hover:opacity-100 transition-opacity">{count}</div>
                          )}
                          <div 
                            className={`w-full rounded-t-lg transition-all duration-500 hover:scale-105 cursor-pointer ${
                              isCurrentHour 
                                ? 'bg-gradient-to-t from-red-600 to-red-400 shadow-lg' 
                                : 'bg-gradient-to-t from-blue-600 to-blue-400'
                            }`}
                            style={{ height: count > 0 ? `${Math.max(height, 8)}%` : '2%', minHeight: '4px' }}
                            title={`${i}:00 - ${count} incident${count !== 1 ? 's' : ''}${isCurrentHour ? ' (Current Hour)' : ''}`}
                          ></div>
                          <div className={`text-[10px] ${isCurrentHour ? 'text-red-600 font-bold' : 'text-slate-500'}`}>
                            {i.toString().padStart(2, '0')}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="mt-3 text-xs text-slate-500 text-center">Hour of Day (24-hour format)</div>
              </div>

              {/* Impact Severity Distribution */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Impact Severity (G-Force)
                </h3>
                <div className="h-64">
                  {allAlerts.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <svg className="w-16 h-16 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <p className="text-sm">No data yet</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {(() => {
                        const low = allAlerts.filter(a => (a.impactG || 0) < 1.5).length;
                        const medium = allAlerts.filter(a => (a.impactG || 0) >= 1.5 && (a.impactG || 0) < 2.5).length;
                        const high = allAlerts.filter(a => (a.impactG || 0) >= 2.5).length;
                        const total = allAlerts.length;
                        
                        return (
                          <>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span className="text-sm font-semibold text-green-700">Low (&lt;1.5G)</span>
                                <span className="text-sm font-bold text-green-700">{low} ({((low/total)*100).toFixed(0)}%)</span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-8 overflow-hidden">
                                <div 
                                  className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                                  style={{ width: `${(low/total)*100}%` }}
                                >
                                  <span className="text-xs font-bold text-white">{low}</span>
                                </div>
                              </div>
                            </div>
                            
                            <div>
                              <div className="flex justify-between mb-1">
                                <span className="text-sm font-semibold text-orange-700">Medium (1.5-2.5G)</span>
                                <span className="text-sm font-bold text-orange-700">{medium} ({((medium/total)*100).toFixed(0)}%)</span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-8 overflow-hidden">
                                <div 
                                  className="bg-gradient-to-r from-orange-500 to-orange-600 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                                  style={{ width: `${(medium/total)*100}%` }}
                                >
                                  <span className="text-xs font-bold text-white">{medium}</span>
                                </div>
                              </div>
                            </div>
                            
                            <div>
                              <div className="flex justify-between mb-1">
                                <span className="text-sm font-semibold text-red-700">High (&gt;2.5G)</span>
                                <span className="text-sm font-bold text-red-700">{high} ({((high/total)*100).toFixed(0)}%)</span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-8 overflow-hidden">
                                <div 
                                  className="bg-gradient-to-r from-red-500 to-red-600 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                                  style={{ width: `${(high/total)*100}%` }}
                                >
                                  <span className="text-xs font-bold text-white">{high}</span>
                                </div>
                              </div>
                            </div>

                            <div className="mt-6 pt-4 border-t border-slate-200">
                              <div className="flex justify-between items-center">
                                <span className="text-sm font-semibold text-slate-700">Average Impact</span>
                                <span className="text-2xl font-bold text-slate-800">
                                  {(allAlerts.reduce((sum, a) => sum + (a.impactG || 0), 0) / total).toFixed(2)}G
                                </span>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Charts Row 2 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Activity Feed */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  Recent Activity
                </h3>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {allAlerts.length === 0 ? (
                    <div className="text-center py-8 text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                      <p className="text-sm">No activity yet</p>
                    </div>
                  ) : (
                    [...allAlerts].reverse().slice(0, 5).map((alert, idx) => (
                      <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors">
                        <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
                          {alert.impactG?.toFixed(1) || 'N/A'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">{alert.vehicleNo}</p>
                          <p className="text-xs text-slate-600 truncate">{alert.location}</p>
                          <p className="text-xs text-slate-500 mt-1">{new Date(alert.timestamp).toLocaleString()}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* System Status */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                  </svg>
                  System Status
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                      <div>
                        <p className="text-sm font-semibold text-green-800">AWS IoT Core</p>
                        <p className="text-xs text-green-600">{connectionStatus}</p>
                      </div>
                    </div>
                    <svg className="w-6 h-6 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                      <div>
                        <p className="text-sm font-semibold text-blue-800">LoRa Gateway</p>
                        <p className="text-xs text-blue-600">Topic: lora/telemetry</p>
                      </div>
                    </div>
                    <svg className="w-6 h-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg border border-purple-200">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-purple-500 rounded-full animate-pulse"></div>
                      <div>
                        <p className="text-sm font-semibold text-purple-800">GPS Tracking</p>
                        <p className="text-xs text-purple-600">Real-time location active</p>
                      </div>
                    </div>
                    <svg className="w-6 h-6 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                  </div>

                  <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-semibold text-slate-600">Uptime</span>
                      <span className="text-xs font-bold text-slate-800">100%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full" style={{ width: '100%' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Row 3 - Advanced Visualizations */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Pie Chart - Impact Distribution */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-indigo-600" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 10a8 8 0 018-8v8h8a8 8 0 11-16 0z" />
                    <path d="M12 2.252A8.014 8.014 0 0117.748 8H12V2.252z" />
                  </svg>
                  Impact Distribution
                </h3>
                <div className="flex items-center justify-center h-48">
                  {allAlerts.length === 0 ? (
                    <div className="text-center text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M2 10a8 8 0 018-8v8h8a8 8 0 11-16 0z" />
                      </svg>
                      <p className="text-sm">No data</p>
                    </div>
                  ) : (
                    <div className="relative w-40 h-40">
                      {(() => {
                        const low = allAlerts.filter(a => (a.impactG || 0) < 1.5).length;
                        const medium = allAlerts.filter(a => (a.impactG || 0) >= 1.5 && (a.impactG || 0) < 2.5).length;
                        const high = allAlerts.filter(a => (a.impactG || 0) >= 2.5).length;
                        const total = allAlerts.length;
                        
                        const lowPercent = (low / total) * 100;
                        const mediumPercent = (medium / total) * 100;
                        const highPercent = (high / total) * 100;
                        
                        return (
                          <>
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                              <circle cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="20" 
                                strokeDasharray={`${lowPercent * 2.51} ${251 - lowPercent * 2.51}`} />
                              <circle cx="50" cy="50" r="40" fill="none" stroke="#f59e0b" strokeWidth="20" 
                                strokeDasharray={`${mediumPercent * 2.51} ${251 - mediumPercent * 2.51}`}
                                strokeDashoffset={`${-lowPercent * 2.51}`} />
                              <circle cx="50" cy="50" r="40" fill="none" stroke="#ef4444" strokeWidth="20" 
                                strokeDasharray={`${highPercent * 2.51} ${251 - highPercent * 2.51}`}
                                strokeDashoffset={`${-(lowPercent + mediumPercent) * 2.51}`} />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="text-center">
                                <div className="text-2xl font-bold text-slate-800">{total}</div>
                                <div className="text-xs text-slate-500">Total</div>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span className="text-xs text-slate-600">Low (&lt;1.5G)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                    <span className="text-xs text-slate-600">Medium (1.5-2.5G)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                    <span className="text-xs text-slate-600">High (&gt;2.5G)</span>
                  </div>
                </div>
              </div>

              {/* Doughnut Chart - Hourly Distribution */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-cyan-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  Time Distribution
                </h3>
                <div className="flex items-center justify-center h-48">
                  {allAlerts.length === 0 ? (
                    <div className="text-center text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                      <p className="text-sm">No data</p>
                    </div>
                  ) : (
                    <div className="relative w-40 h-40">
                      {(() => {
                        const morning = allAlerts.filter(a => {
                          const hour = new Date(a.timestamp).getHours();
                          return hour >= 6 && hour < 12;
                        }).length;
                        const afternoon = allAlerts.filter(a => {
                          const hour = new Date(a.timestamp).getHours();
                          return hour >= 12 && hour < 18;
                        }).length;
                        const evening = allAlerts.filter(a => {
                          const hour = new Date(a.timestamp).getHours();
                          return hour >= 18 && hour < 24;
                        }).length;
                        const night = allAlerts.filter(a => {
                          const hour = new Date(a.timestamp).getHours();
                          return hour >= 0 && hour < 6;
                        }).length;
                        const total = allAlerts.length;
                        
                        const morningPercent = (morning / total) * 100;
                        const afternoonPercent = (afternoon / total) * 100;
                        const eveningPercent = (evening / total) * 100;
                        const nightPercent = (night / total) * 100;
                        
                        return (
                          <>
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                              <circle cx="50" cy="50" r="35" fill="none" stroke="#fbbf24" strokeWidth="30" 
                                strokeDasharray={`${morningPercent * 2.2} ${220 - morningPercent * 2.2}`} />
                              <circle cx="50" cy="50" r="35" fill="none" stroke="#f97316" strokeWidth="30" 
                                strokeDasharray={`${afternoonPercent * 2.2} ${220 - afternoonPercent * 2.2}`}
                                strokeDashoffset={`${-morningPercent * 2.2}`} />
                              <circle cx="50" cy="50" r="35" fill="none" stroke="#8b5cf6" strokeWidth="30" 
                                strokeDasharray={`${eveningPercent * 2.2} ${220 - eveningPercent * 2.2}`}
                                strokeDashoffset={`${-(morningPercent + afternoonPercent) * 2.2}`} />
                              <circle cx="50" cy="50" r="35" fill="none" stroke="#1e40af" strokeWidth="30" 
                                strokeDasharray={`${nightPercent * 2.2} ${220 - nightPercent * 2.2}`}
                                strokeDashoffset={`${-(morningPercent + afternoonPercent + eveningPercent) * 2.2}`} />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="text-center">
                                <div className="text-2xl font-bold text-slate-800">{total}</div>
                                <div className="text-xs text-slate-500">Alerts</div>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
                    <span className="text-slate-600">Morning</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                    <span className="text-slate-600">Afternoon</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                    <span className="text-slate-600">Evening</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-blue-800 rounded-full"></div>
                    <span className="text-slate-600">Night</span>
                  </div>
                </div>
              </div>

              {/* Radar Chart - Impact Metrics */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-pink-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5.05 3.636a1 1 0 010 1.414 7 7 0 000 9.9 1 1 0 11-1.414 1.414 9 9 0 010-12.728 1 1 0 011.414 0zm9.9 0a1 1 0 011.414 0 9 9 0 010 12.728 1 1 0 11-1.414-1.414 7 7 0 000-9.9 1 1 0 010-1.414zM7.879 6.464a1 1 0 010 1.414 3 3 0 000 4.243 1 1 0 11-1.415 1.414 5 5 0 010-7.07 1 1 0 011.415 0zm4.242 0a1 1 0 011.415 0 5 5 0 010 7.072 1 1 0 01-1.415-1.415 3 3 0 000-4.242 1 1 0 010-1.415zM10 9a1 1 0 011 1v.01a1 1 0 11-2 0V10a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                  Severity Radar
                </h3>
                <div className="flex items-center justify-center h-48">
                  {allAlerts.length === 0 ? (
                    <div className="text-center text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M5.05 3.636a1 1 0 010 1.414 7 7 0 000 9.9 1 1 0 11-1.414 1.414 9 9 0 010-12.728 1 1 0 011.414 0zm9.9 0a1 1 0 011.414 0 9 9 0 010 12.728 1 1 0 11-1.414-1.414 7 7 0 000-9.9 1 1 0 010-1.414zM7.879 6.464a1 1 0 010 1.414 3 3 0 000 4.243 1 1 0 11-1.415 1.414 5 5 0 010-7.07 1 1 0 011.415 0zm4.242 0a1 1 0 011.415 0 5 5 0 010 7.072 1 1 0 01-1.415-1.415 3 3 0 000-4.242 1 1 0 010-1.415zM10 9a1 1 0 011 1v.01a1 1 0 11-2 0V10a1 1 0 011-1z" clipRule="evenodd" />
                      </svg>
                      <p className="text-sm">No data</p>
                    </div>
                  ) : (
                    <svg className="w-full h-full" viewBox="0 0 200 200">
                      {/* Grid circles */}
                      <circle cx="100" cy="100" r="80" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                      <circle cx="100" cy="100" r="60" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                      <circle cx="100" cy="100" r="40" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                      <circle cx="100" cy="100" r="20" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                      
                      {/* Axes */}
                      <line x1="100" y1="100" x2="100" y2="20" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="100" y1="100" x2="169" y2="60" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="100" y1="100" x2="169" y2="140" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="100" y1="100" x2="100" y2="180" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="100" y1="100" x2="31" y2="140" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="100" y1="100" x2="31" y2="60" stroke="#cbd5e1" strokeWidth="1" />
                      
                      {(() => {
                        const avgImpact = allAlerts.reduce((sum, a) => sum + (a.impactG || 0), 0) / allAlerts.length;
                        const maxImpact = Math.max(...allAlerts.map(a => (a.impactG || 0)));
                        const minImpact = Math.min(...allAlerts.map(a => (a.impactG || 0)));
                        const frequency = allAlerts.length;
                        const recentness = allAlerts.filter(a => Date.now() - new Date(a.timestamp).getTime() < 3600000).length;
                        
                        const normalize = (val: number, max: number) => Math.min((val / max) * 80, 80);
                        
                        const points = [
                          { x: 100, y: 100 - normalize(avgImpact, 5) }, // Top
                          { x: 100 + normalize(maxImpact, 5) * 0.866, y: 100 - normalize(maxImpact, 5) * 0.5 }, // Top-right
                          { x: 100 + normalize(frequency, 20) * 0.866, y: 100 + normalize(frequency, 20) * 0.5 }, // Bottom-right
                          { x: 100, y: 100 + normalize(recentness, 10) }, // Bottom
                          { x: 100 - normalize(minImpact, 5) * 0.866, y: 100 + normalize(minImpact, 5) * 0.5 }, // Bottom-left
                          { x: 100 - normalize(allAlerts.length, 20) * 0.866, y: 100 - normalize(allAlerts.length, 20) * 0.5 }, // Top-left
                        ];
                        
                        const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
                        
                        return (
                          <>
                            <path d={pathData} fill="rgba(236, 72, 153, 0.3)" stroke="#ec4899" strokeWidth="2" />
                            {points.map((p, i) => (
                              <circle key={i} cx={p.x} cy={p.y} r="4" fill="#ec4899" />
                            ))}
                          </>
                        );
                      })()}
                      
                      {/* Labels */}
                      <text x="100" y="15" textAnchor="middle" fontSize="10" fill="#64748b">Avg</text>
                      <text x="175" y="65" textAnchor="start" fontSize="10" fill="#64748b">Max</text>
                      <text x="175" y="145" textAnchor="start" fontSize="10" fill="#64748b">Freq</text>
                      <text x="100" y="195" textAnchor="middle" fontSize="10" fill="#64748b">Recent</text>
                      <text x="25" y="145" textAnchor="end" fontSize="10" fill="#64748b">Min</text>
                      <text x="25" y="65" textAnchor="end" fontSize="10" fill="#64748b">Count</text>
                    </svg>
                  )}
                </div>
              </div>
            </div>

            {/* Charts Row 4 - Area & Heatmap */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Area Chart - Cumulative Incidents */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-teal-600" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                  </svg>
                  Cumulative Trend
                </h3>
                <div className="h-48">
                  {allAlerts.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                        </svg>
                        <p className="text-sm">No data</p>
                      </div>
                    </div>
                  ) : (
                    <svg className="w-full h-full" viewBox="0 0 400 150" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.6" />
                          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.1" />
                        </linearGradient>
                      </defs>
                      {(() => {
                        const sortedAlerts = [...allAlerts].sort((a, b) => 
                          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                        );
                        const points = sortedAlerts.map((_, idx) => ({
                          x: (idx / (sortedAlerts.length - 1 || 1)) * 380 + 10,
                          y: 140 - ((idx + 1) / sortedAlerts.length) * 120
                        }));
                        
                        const pathData = points.length > 0
                          ? `M 10 140 ${points.map(p => `L ${p.x} ${p.y}`).join(' ')} L ${points[points.length - 1]?.x || 10} 140 Z`
                          : '';
                        
                        return (
                          <>
                            <path d={pathData} fill="url(#areaGradient)" />
                            <polyline
                              points={points.map(p => `${p.x},${p.y}`).join(' ')}
                              fill="none"
                              stroke="#06b6d4"
                              strokeWidth="3"
                            />
                            {points.map((p, i) => (
                              <circle key={i} cx={p.x} cy={p.y} r="3" fill="#0891b2" />
                            ))}
                          </>
                        );
                      })()}
                    </svg>
                  )}
                </div>
              </div>

              {/* Heatmap - Day/Hour Pattern */}
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-rose-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                  </svg>
                  Activity Heatmap
                </h3>
                <div className="h-48 overflow-auto">
                  {allAlerts.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <svg className="w-12 h-12 mx-auto mb-2 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                        </svg>
                        <p className="text-sm">No data</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-8 gap-1">
                      {Array.from({ length: 7 }).map((_, day) => (
                        Array.from({ length: 8 }).map((_, hour) => {
                          const count = allAlerts.filter(a => {
                            const date = new Date(a.timestamp);
                            return date.getDay() === day && Math.floor(date.getHours() / 3) === hour;
                          }).length;
                          const maxCount = Math.max(...Array.from({ length: 56 }).map((_, i) => {
                            const d = Math.floor(i / 8);
                            const h = i % 8;
                            return allAlerts.filter(a => {
                              const date = new Date(a.timestamp);
                              return date.getDay() === d && Math.floor(date.getHours() / 3) === h;
                            }).length;
                          }), 1);
                          const intensity = count / maxCount;
                          const color = intensity === 0 ? '#f1f5f9' :
                                       intensity < 0.25 ? '#fef3c7' :
                                       intensity < 0.5 ? '#fcd34d' :
                                       intensity < 0.75 ? '#f59e0b' : '#dc2626';
                          
                          return (
                            <div
                              key={`${day}-${hour}`}
                              className="aspect-square rounded transition-all hover:scale-110"
                              style={{ backgroundColor: color }}
                              title={`${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]} ${hour * 3}:00 - ${count} alerts`}
                            />
                          );
                        })
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                  <span>Less</span>
                  <div className="flex gap-1">
                    <div className="w-4 h-4 bg-slate-100 rounded"></div>
                    <div className="w-4 h-4 bg-yellow-100 rounded"></div>
                    <div className="w-4 h-4 bg-yellow-300 rounded"></div>
                    <div className="w-4 h-4 bg-orange-500 rounded"></div>
                    <div className="w-4 h-4 bg-red-600 rounded"></div>
                  </div>
                  <span>More</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === "history" && (
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
            <div className="flex items-center gap-2 mb-4">
              <svg className="w-6 h-6 text-slate-700" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <h3 className="text-lg font-bold text-slate-800">Alert History</h3>
              <span className="ml-auto px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold">
                {allAlerts.length} Records
              </span>
            </div>
            {allAlerts.length > 0 ? (
              <div className="space-y-2">
                {allAlerts.map((alert, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-4 bg-gradient-to-r from-slate-50 to-blue-50 rounded-xl hover:from-slate-100 hover:to-blue-100 transition-all border-l-4 border-blue-500 shadow-sm">
                    <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center flex-shrink-0 shadow-md">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-800">{alert.vehicleNo}</p>
                      <p className="text-xs text-slate-600 font-mono">{alert.alertId}</p>
                      <p className="text-xs text-slate-500 mt-1">📍 {alert.latitude.toFixed(6)}, {alert.longitude.toFixed(6)}</p>
                    </div>
                    <div className="text-right">
                      {alert.impactG && (
                        <p className="text-sm font-bold text-red-600 mb-1">{alert.impactG}G</p>
                      )}
                      <p className="text-xs font-bold text-slate-600">{alert.receivedAt}</p>
                      <p className="text-xs text-slate-400">Received</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <svg className="w-16 h-16 text-slate-300 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <p className="text-sm text-slate-500 font-semibold">No alert history yet</p>
                <p className="text-xs text-slate-400 mt-1">History will appear as alerts are received</p>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
