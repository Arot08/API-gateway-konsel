export interface DatabaseHealthInfo {
  name?: string;
  isConnected: boolean;
  latencyMs?: number;
  error?: string;
}

export interface SystemHealthResponse {
  status: 'UP' | 'PARTIAL_OUTAGE' | 'DOWN';
  gateway: {
    status: string;
    uptimeSeconds: number;
    timestamp: string;
  };
  databases: {
    sqlServer: DatabaseHealthInfo;
    mysql: DatabaseHealthInfo;
  };
}

export interface DbHealthResponse {
  sqlServer: DatabaseHealthInfo;
  mysql: DatabaseHealthInfo;
}

