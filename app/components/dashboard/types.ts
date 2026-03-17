export interface AlertData {
  alertId: string;
  location: string;
  locality: string;
  latitude: number;
  longitude: number;
  vehicleNo: string;
  description: string;
  status: string;
  timestamp: number;
  receivedAt?: string; // Time when dashboard received the data
  impactG?: number; // Impact force in G (for crash alerts)
  sourceTopic?: string; // Which MQTT topic the alert came from
}

export interface ConnectionStatus {
  status: string;
  isConnected: boolean;
  lastUpdate: Date | null;
}
