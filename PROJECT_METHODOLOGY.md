# ESP32 Accident Alert System - Project Methodology

## Table of Contents
1. [System Overview](#system-overview)
2. [System Architecture](#system-architecture)
3. [Data Flow Diagram](#data-flow-diagram)
4. [Component Interaction Flow](#component-interaction-flow)
5. [Alert Processing Flow](#alert-processing-flow)
6. [Map Animation Flow](#map-animation-flow)
7. [Technology Stack](#technology-stack)

---

## System Overview

The ESP32 Accident Alert System is a real-time emergency monitoring solution that detects vehicle accidents using IoT sensors and displays alerts on a web dashboard with precise GPS location tracking.

---

## System Block Diagram

```
╔═══════════════════════════════════════════════════════════════════════════╗
║              ESP32 ACCIDENT ALERT SYSTEM - COMPLETE ARCHITECTURE          ║
╚═══════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────────────────┐
│                          HARDWARE LAYER (ESP32 Device)                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌──────────────┐      ┌──────────────┐      ┌──────────────┐          │
│    │              │      │              │      │              │          │
│    │ GPS Module   │      │Accelerometer │      │  LoRa Module │          │
│    │  (NEO-6M)    │      │  (MPU6050)   │      │  (SX1276)    │          │
│    │              │      │              │      │              │          │
│    │ • Latitude   │      │ • Impact G   │      │ • 868/915MHz │          │
│    │ • Longitude  │      │ • X,Y,Z Axis │      │ • 10km Range │          │
│    │              │      │              │      │              │          │
│    └──────┬───────┘      └──────┬───────┘      └──────┬───────┘          │
│           │                     │                     │                   │
│           └─────────────────────┼─────────────────────┘                   │
│                                 │                                         │
│                                 ▼                                         │
│                      ┌─────────────────────┐                             │
│                      │                     │                             │
│                      │     ESP32 MCU       │                             │
│                      │  (Main Controller)  │                             │
│                      │                     │                             │
│                      │ • Data Processing   │                             │
│                      │ • Packet Formation  │                             │
│                      │ • UART/I2C/SPI      │                             │
│                      │                     │                             │
│                      └──────────┬──────────┘                             │
│                                 │                                         │
└─────────────────────────────────┼─────────────────────────────────────────┘
                                  │
                                  │ LoRa Transmission
                                  │ (Wireless)
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CLOUD LAYER (AWS IoT Core)                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │   LoRa Gateway      │                               │
│                      │                     │                               │
│                      └──────────┬──────────┘                               │
│                                 │                                           │
│                                 ▼                                           │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │   AWS IoT Core      │                               │
│                      │   MQTT Broker       │                               │
│                      │                     │                               │
│                      │ • Endpoint:         │                               │
│                      │   a10ndj6af7jzj8... │                               │
│                      │ • Region: us-east-1 │                               │
│                      │ • Topic:            │                               │
│                      │   lora/telemetry    │                               │
│                      │                     │                               │
│                      └──────────┬──────────┘                               │
│                                 │                                           │
│                                 ▼                                           │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │  AWS Cognito        │                               │
│                      │  Identity Pool      │                               │
│                      │                     │                               │
│                      │ • Guest Access      │                               │
│                      │ • Temp Credentials  │                               │
│                      │                     │                               │
│                      └──────────┬──────────┘                               │
│                                 │                                           │
└─────────────────────────────────┼─────────────────────────────────────────┘
                                  │
                                  │ MQTT over WebSocket
                                  │ (WSS)
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    APPLICATION LAYER (Web Dashboard)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │   AWS Amplify v6    │                               │
│                      │   @aws-amplify/     │                               │
│                      │   pubsub            │                               │
│                      │                     │                               │
│                      │ • Subscribe Topic   │                               │
│                      │ • Parse Messages    │                               │
│                      │ • Filter Data       │                               │
│                      │                     │                               │
│                      └──────────┬──────────┘                               │
│                                 │                                           │
│                                 ▼                                           │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │   Next.js 16 App    │                               │
│                      │   (page.tsx)        │                               │
│                      │                     │                               │
│                      │ • State Management  │                               │
│                      │ • Alert Processing  │                               │
│                      │ • Component Control │                               │
│                      │                     │                               │
│                      └──────────┬──────────┘                               │
│                                 │                                           │
│         ┌───────────────────────┼───────────────────────┐                 │
│         │                       │                       │                 │
│         ▼                       ▼                       ▼                 │
│  ┌─────────────┐      ┌─────────────┐      ┌─────────────┐              │
│  │             │      │             │      │             │              │
│  │ Alert Card  │      │  Live Map   │      │System Logs  │              │
│  │             │      │             │      │             │              │
│  │ • Details   │      │ • Leaflet   │      │ • Real-time │              │
│  │ • Impact G  │      │ • Globe     │      │ • Filtering │              │
│  │ • Location  │      │   Animation │      │ • Export    │              │
│  │ • Actions   │      │ • Markers   │      │             │              │
│  │             │      │ • Geocoding │      │             │              │
│  │             │      │             │      │             │              │
│  └─────────────┘      └─────────────┘      └─────────────┘              │
│                                                                             │
│                      ┌─────────────────────┐                               │
│                      │                     │                               │
│                      │  OpenStreetMap API  │                               │
│                      │                     │                               │
│                      │ • Reverse Geocoding │                               │
│                      │ • Address Lookup    │                               │
│                      │ • Map Tiles         │                               │
│                      │                     │                               │
│                      └─────────────────────┘                               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

DATA FLOW:
1. Accident Detected → GPS + Accelerometer read data
2. ESP32 formats packet: "ID:xxx, STATUS:CRASH, LAT:xx.xx, LON:xx.xx, IMPACT:xG"
3. LoRa transmits to Gateway → AWS IoT Core
4. MQTT publishes to topic: lora/telemetry
5. Web Dashboard subscribes via AWS Amplify PubSub
6. Message parsed, validated, and displayed
7. Map animates with globe rotation to exact location
8. Address reverse geocoded from coordinates
```│   AWS IoT Core       │         │   Browser Storage    │                │
│  │                      │         │                      │                │
│  │ • MQTT Broker        │         │ • Session Storage    │                │
│  │ • Topic: lora/telem  │         │ • Local State        │                │
│  │ • Message Queue      │         │ • No Persistence     │                │
│  │ • Real-time Stream   │         │ • Memory Only        │                │
│  │                      │         │                      │                │
│  └──────────────────────┘         └──────────────────────┘                │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Key Features
- Real-time accident detection via ESP32 sensors
- GPS coordinate tracking
- Impact force measurement (G-force)
- Live map visualization with cinematic globe rotation
- Reverse geocoding for human-readable addresses
- AWS IoT Core for reliable message delivery
- Full-screen map view for emergency response

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     ESP32 ACCIDENT ALERT SYSTEM                  │
└─────────────────────────────────────────────────────────────────┘

┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│   ESP32      │         │   AWS IoT    │         │     Web      │
│   Device     │────────▶│     Core     │────────▶│  Dashboard   │
│              │  MQTT   │              │  MQTT   │  (Next.js)   │
│              │  LoRa   │  Endpoint:   │  WSS    │              │
└──────────────┘         │  a10ndj6...  │         └──────────────┘
      │                  └──────────────┘                │
      │                         │                        │
   Sensors              Message Broker            AWS Amplify v6
   - GPS                - Topic:                  @aws-amplify/pubsub
   - Accelerometer      lora/telemetry            - Cognito Auth
   - Impact Detector    - Region: us-east-1      - PubSub Subscribe
                        - MQTT over WSS           - Real-time Updates
```

### Hardware Layer
- **ESP32 Microcontroller**: Main processing unit
- **GPS Module**: Provides latitude/longitude coordinates
- **Accelerometer**: Detects impact force (G-force)
- **LoRa Module**: Long-range wireless communication

### Cloud Layer
- **AWS IoT Core**: MQTT message broker
- **Topic**: `lora/telemetry`
- **Region**: us-east-1
- **Authentication**: AWS Cognito Identity Pool

### Application Layer
- **Next.js 16**: React framework with App Router
- **AWS Amplify v6**: Authentication and configuration
- **@aws-amplify/pubsub**: MQTT PubSub for IoT messaging
- **Leaflet**: Interactive map library
- **OpenStreetMap**: Map tiles and geocoding
- **Lottie React**: Animation library

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         DATA FLOW SEQUENCE                           │
└─────────────────────────────────────────────────────────────────────┘

1. ACCIDENT DETECTION
   ┌──────────┐
   │  Impact  │
   │ Detected │
   └────┬─────┘
        │
        ▼
   ┌──────────────────┐
   │ ESP32 Reads:     │
   │ - GPS (LAT/LON)  │
   │ - Impact (G)     │
   │ - Timestamp      │
   │ - Vehicle ID     │
   └────┬─────────────┘
        │
        ▼

2. DATA TRANSMISSION
   ┌──────────────────────────────┐
   │ Format Packet:               │
   │ ID:ESP32-001,                │
   │ STATUS:CRASH,                │
   │ LAT:12.971600,               │
   │ LON:77.594597,               │
   │ IMPACT:8.5G                  │
   └────┬─────────────────────────┘
        │
        ▼
   ┌──────────────────┐
   │ Send via LoRa    │
   │ to Gateway       │
   └────┬─────────────┘
        │
        ▼
   ┌──────────────────┐
   │ Publish to       │
   │ AWS IoT Core     │
   │ Topic:           │
   │ lora/telemetry   │
   └────┬─────────────┘
        │
        ▼

3. CLOUD PROCESSING
   ┌──────────────────┐
   │ AWS IoT Core     │
   │ Receives Message │
   └────┬─────────────┘
        │
        ▼
   ┌──────────────────┐
   │ Broadcast to     │
   │ All Subscribers  │
   └────┬─────────────┘
        │
        ▼

4. DASHBOARD RECEPTION
   ┌──────────────────────────┐
   │ Web Dashboard            │
   │ AWS Amplify v6           │
   │ @aws-amplify/pubsub      │
   │ Subscribes to Topic      │
   └────┬─────────────────────┘
        │
        ▼
   ┌──────────────────────────┐
   │ Filter Messages:         │
   │ - Ignore cached (10s)    │
   │ - Only lora/telemetry    │
   │ - Validate GPS data      │
   └────┬─────────────────────┘
        │
        ▼

5. DATA PARSING
   ┌──────────────────────────┐
   │ Parse Packet String:     │
   │ - Extract ID             │
   │ - Extract STATUS         │
   │ - Extract LAT/LON        │
   │ - Extract IMPACT         │
   └────┬─────────────────────┘
        │
        ▼

6. GEOCODING
   ┌──────────────────────────┐
   │ Reverse Geocode:         │
   │ LAT/LON → Address        │
   │ (OpenStreetMap API)      │
   └────┬─────────────────────┘
        │
        ▼
   ┌──────────────────────────┐
   │ Result:                  │
   │ "Ashokanagar,            │
   │  Bengaluru, Karnataka"   │
   └────┬─────────────────────┘
        │
        ▼

7. DISPLAY
   ┌──────────────────────────┐
   │ Update Dashboard:        │
   │ - Alert Card             │
   │ - Live Map (animate)     │
   │ - Notification           │
   │ - System Logs            │
   │ - Stats Counter          │
   └──────────────────────────┘
```

---

## Component Interaction Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    DASHBOARD COMPONENTS                          │
└─────────────────────────────────────────────────────────────────┘

                    ┌──────────────┐
                    │   page.tsx   │
                    │  (Main App)  │
                    └──────┬───────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
           ▼               ▼               ▼
    ┌──────────┐    ┌──────────┐   ┌──────────┐
    │  Alert   │    │   Live   │   │  System  │
    │   Card   │    │   Map    │   │   Logs   │
    └──────────┘    └──────────┘   └──────────┘
           │               │               │
           │               │               │
           └───────────────┼───────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │ Notification │
                    │   (Toast)    │
                    └──────────────┘

COMPONENT RESPONSIBILITIES:

1. page.tsx (Main Controller)
   - AWS IoT connection
   - Message subscription
   - Data parsing
   - State management
   - Alert distribution

2. AlertCard
   - Display alert details
   - Show impact force
   - Reverse geocoding
   - Action buttons

3. LiveMap
   - Leaflet map initialization
   - Globe rotation animation
   - Marker placement
   - Full-screen mode
   - Address display

4. SystemLogs
   - Real-time log display
   - Connection status
   - Debug information

5. Notification
   - Alert popup
   - Sound notification
   - Auto-dismiss
```

---

## Alert Processing Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    ALERT PROCESSING PIPELINE                     │
└─────────────────────────────────────────────────────────────────┘

START: Message Received from AWS IoT
│
├─▶ Step 1: Extract Topic
│   │
│   ├─▶ Check Symbol(topic)
│   └─▶ Verify: topic === 'lora/telemetry'
│       │
│       ├─▶ YES: Continue
│       └─▶ NO: Reject & Log
│
├─▶ Step 2: Time Validation
│   │
│   ├─▶ Calculate: timeSinceStart
│   └─▶ Check: timeSinceStart > 10000ms
│       │
│       ├─▶ YES: Continue (Fresh message)
│       └─▶ NO: Reject (Cached message)
│
├─▶ Step 3: Parse Packet
│   │
│   ├─▶ Check format: messageData.packet exists?
│   │   │
│   │   ├─▶ YES: Parse AWS IoT format
│   │   │   │
│   │   │   ├─▶ Split by comma
│   │   │   ├─▶ Extract key:value pairs
│   │   │   │   - ID → alertId, vehicleNo
│   │   │   │   - STATUS → status, description
│   │   │   │   - LAT → latitude
│   │   │   │   - LON → longitude
│   │   │   │   - IMPACT → impactG
│   │   │   └─▶ Store in parsedData
│   │   │
│   │   └─▶ NO: Check comma-separated format
│   │       │
│   │       └─▶ Parse: ID:xxx,STATUS:xxx,LAT:xxx...
│   │
│   └─▶ Result: Structured data object
│
├─▶ Step 4: Validate GPS
│   │
│   ├─▶ Check: latitude exists?
│   ├─▶ Check: longitude exists?
│   │
│   ├─▶ YES: Continue
│   └─▶ NO: Reject & Log "Missing GPS"
│
├─▶ Step 5: Generate Missing Fields
│   │
│   ├─▶ alertId missing?
│   │   └─▶ Generate: ALT{timestamp}
│   │
│   ├─▶ vehicleNo missing?
│   │   └─▶ Use: alertId
│   │
│   └─▶ location missing?
│       └─▶ Format: "LAT, LON"
│
├─▶ Step 6: Add Metadata
│   │
│   ├─▶ receivedAt: Current timestamp
│   ├─▶ sourceTopic: 'lora/telemetry'
│   └─▶ timestamp: Date.now()
│
├─▶ Step 7: Update State
│   │
│   ├─▶ setCurrentAlert(messageData)
│   ├─▶ setAllAlerts([new, ...old])
│   ├─▶ setTotalAlertCount(count + 1)
│   └─▶ setShowNotification(true)
│
├─▶ Step 8: Trigger UI Updates
│   │
│   ├─▶ AlertCard: Display alert
│   ├─▶ LiveMap: Animate to location
│   ├─▶ Notification: Show popup
│   ├─▶ SystemLogs: Add log entry
│   └─▶ StatsCard: Update counters
│
└─▶ END: Alert Displayed

ERROR HANDLING:
├─▶ Parse Error → Log & Reject
├─▶ Missing GPS → Log & Reject
├─▶ Invalid Topic → Log & Reject
└─▶ Network Error → Reconnect after 5s
```

---

## Map Animation Flow

```
┌─────────────────────────────────────────────────────────────────┐
│              CINEMATIC GLOBE ROTATION ANIMATION                  │
└─────────────────────────────────────────────────────────────────┘

TRIGGER: New alert received with GPS coordinates
│
├─▶ Initialize
│   │
│   ├─▶ Set isAnimating = true
│   ├─▶ Show "🌍 Locating on globe..." overlay
│   └─▶ Calculate target: (targetLat, targetLon)
│
├─▶ Stage 0: Start Position (0ms)
│   │
│   ├─▶ Position: Opposite side of Earth
│   ├─▶ Coordinates: (targetLat, targetLon - 180°)
│   ├─▶ Zoom Level: 2 (Space view)
│   └─▶ Animation: None (instant)
│
├─▶ Stage 1: First Rotation (200ms - 1000ms)
│   │
│   ├─▶ Position: (targetLat + 10°, targetLon - 135°)
│   ├─▶ Zoom Level: 2
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.05 (very smooth)
│   └─▶ Effect: Globe rotates 45° eastward
│
├─▶ Stage 2: Continue Rotation (1000ms - 1800ms)
│   │
│   ├─▶ Position: (targetLat + 15°, targetLon - 90°)
│   ├─▶ Zoom Level: 2.5
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.05
│   └─▶ Effect: Globe rotates another 45°
│
├─▶ Stage 3: Approach Target (1800ms - 2600ms)
│   │
│   ├─▶ Position: (targetLat + 10°, targetLon - 45°)
│   ├─▶ Zoom Level: 3
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.05
│   └─▶ Effect: Globe rotates, getting closer
│
├─▶ Stage 4: Center on Target (2600ms - 3400ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 3.5
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.1
│   └─▶ Effect: Globe centers on target location
│
├─▶ Stage 5: Zoom to Continent (3400ms - 4400ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 5
│   ├─▶ Duration: 1.0 second
│   ├─▶ Easing: 0.15
│   └─▶ Effect: Zoom in to continent view
│
├─▶ Stage 6: Zoom to Country (4400ms - 5400ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 8
│   ├─▶ Duration: 1.0 second
│   ├─▶ Easing: 0.2
│   └─▶ Effect: Zoom in to country view
│
├─▶ Stage 7: Zoom to Region (5400ms - 6300ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 11
│   ├─▶ Duration: 0.9 seconds
│   ├─▶ Easing: 0.25
│   └─▶ Effect: Zoom in to regional view
│
├─▶ Stage 8: Zoom to City (6300ms - 7100ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 14
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.25
│   └─▶ Effect: Zoom in to city view
│
├─▶ Stage 9: Final Zoom to Street (7100ms - 7900ms)
│   │
│   ├─▶ Position: (targetLat, targetLon)
│   ├─▶ Zoom Level: 18 (Street level)
│   ├─▶ Duration: 0.8 seconds
│   ├─▶ Easing: 0.3 (slightly faster)
│   └─▶ Effect: Final zoom to exact location
│
├─▶ Complete (7900ms)
│   │
│   ├─▶ Set isAnimating = false
│   ├─▶ Hide loading overlay
│   ├─▶ Show marker with popup
│   └─▶ Display address information
│
└─▶ END: Map shows exact accident location

ANIMATION CHARACTERISTICS:
├─▶ Total Duration: ~7.9 seconds
├─▶ Rotation Phase: 2.6 seconds (Stages 1-4)
├─▶ Zoom Phase: 5.3 seconds (Stages 5-9)
├─▶ Easing: Logarithmic (slower at start, faster at end)
└─▶ Visual Effect: Cinematic globe rotation + zoom
```

---

## Technology Stack

### Frontend
```
┌─────────────────────────────────────────┐
│           FRONTEND STACK                │
├─────────────────────────────────────────┤
│ Framework:     Next.js 16 (App Router)  │
│ Language:      TypeScript 5             │
│ UI Library:    React 19                 │
│ Styling:       Tailwind CSS 4           │
│ State:         React Hooks (useState)   │
│ Maps:          Leaflet.js 1.9           │
│ Map Tiles:     OpenStreetMap            │
│ Animations:    Lottie React 2.4         │
│ Icons:         Heroicons (SVG)          │
└─────────────────────────────────────────┘
```

### Backend / Cloud
```
┌─────────────────────────────────────────┐
│          BACKEND / CLOUD STACK          │
├─────────────────────────────────────────┤
│ IoT Platform:  AWS IoT Core             │
│ Protocol:      MQTT over WebSocket      │
│ Auth:          AWS Cognito Identity Pool│
│ Identity Pool: us-east-1:fe79ce95...    │
│ SDK:           AWS Amplify v6.16.2      │
│ PubSub:        @aws-amplify/pubsub 6.1  │
│ Endpoint:      a10ndj6af7jzj8-ats.iot...│
│ Region:        us-east-1                │
│ Topic:         lora/telemetry           │
│ Auth Mode:     Guest Access (Unauthent.)│
└─────────────────────────────────────────┘
```

### Hardware
```
┌─────────────────────────────────────────┐
│           HARDWARE STACK                │
├─────────────────────────────────────────┤
│ MCU:           ESP32                    │
│ GPS:           NEO-6M / NEO-7M          │
│ Accelerometer: MPU6050 / ADXL345       │
│ Wireless:      LoRa (SX1276/SX1278)    │
│ Protocol:      MQTT                     │
└─────────────────────────────────────────┘
```

### APIs & Services
```
┌─────────────────────────────────────────┐
│         EXTERNAL SERVICES               │
├─────────────────────────────────────────┤
│ Geocoding:     Nominatim (OSM)          │
│ Map Tiles:     OpenStreetMap            │
│ Time Sync:     Browser API              │
│ Audio:         Web Audio API            │
└─────────────────────────────────────────┘
```

---

## Data Packet Format

### ESP32 to AWS IoT
```json
{
  "packet": "ID:ESP32-001, STATUS:CRASH, LAT:12.971600, LON:77.594597, IMPACT:8.5G, AX:2.3, TRUCK:15.2",
  "rssi": -65,
  "snr": 8.5
}
```

### Parsed Dashboard Format
```json
{
  "alertId": "ESP32-001",
  "vehicleNo": "ESP32-001",
  "status": "CRASH",
  "description": "Crash Detected",
  "latitude": 12.971600,
  "longitude": 77.594597,
  "impactG": 8.5,
  "accelerationX": 2.3,
  "truckAngle": 15.2,
  "location": "12.971600, 77.594597",
  "timestamp": 1708617600000,
  "receivedAt": "02/22/2026, 10:30:45 AM",
  "sourceTopic": "lora/telemetry",
  "rssi": -65,
  "snr": 8.5
}
```

### Geocoded Address Format
```json
{
  "address": "Ashokanagar, Bengaluru, Karnataka",
  "coordinates": "12.971600, 77.594597"
}
```

---

## System Requirements

### Minimum Requirements
- **Browser**: Chrome 90+, Firefox 88+, Safari 14+
- **Internet**: 2 Mbps (for real-time updates)
- **Screen**: 1280x720 minimum resolution
- **JavaScript**: Enabled
- **WebSocket**: Supported

### Recommended Requirements
- **Browser**: Latest Chrome/Edge
- **Internet**: 5+ Mbps
- **Screen**: 1920x1080 or higher
- **Device**: Desktop/Laptop for full-screen map

---

## Security Considerations

1. **AWS IoT Authentication**
   - AWS Amplify v6 with Cognito Identity Pool
   - Guest access enabled (allowGuestAccess: true)
   - Unauthenticated access for dashboard
   - Read-only MQTT subscription permissions
   - No device provisioning from dashboard
   - Identity Pool ID: us-east-1:fe79ce95-5d76-438f-8518-3ce2745fd052

2. **Data Validation**
   - GPS coordinate validation
   - Message timestamp verification
   - Topic filtering (only lora/telemetry)

3. **Client-Side Security**
   - No sensitive data storage
   - Session-only alert history
   - HTTPS required for production

---

## Future Enhancements

1. **Database Integration**
   - Store alert history in DynamoDB
   - Historical data analysis
   - Alert statistics dashboard

2. **Multi-Vehicle Support**
   - Track multiple vehicles simultaneously
   - Vehicle fleet management
   - Route history visualization

3. **Emergency Integration**
   - Auto-dispatch to emergency services
   - SMS/Email notifications
   - Integration with 911 systems

4. **Advanced Analytics**
   - Accident hotspot detection
   - Impact severity classification
   - Predictive maintenance alerts

---

## Conclusion

This ESP32 Accident Alert System provides a complete end-to-end solution for real-time vehicle accident detection and emergency response. The system leverages IoT sensors, cloud messaging, and modern web technologies to deliver a responsive and reliable monitoring platform.

**Key Strengths:**
- Real-time data transmission
- Accurate GPS tracking
- Cinematic map visualization
- Scalable cloud architecture
- User-friendly interface

**Project Status:** Production Ready ✅

---

*Document Version: 1.0*  
*Last Updated: February 22, 2026*  
*Author: ESP32 Dashboard Team*
