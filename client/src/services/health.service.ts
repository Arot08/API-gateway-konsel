import apiClient from './api';
import type { SystemHealthResponse, DbHealthResponse } from '@/types/health.types';

export const healthService = {
  /**
   * Mengambil status kesehatan API Gateway dan Database
   * Endpoint: GET /health
   */
  async getHealth(): Promise<SystemHealthResponse> {
    const response = await apiClient.get<SystemHealthResponse>('/health');
    return response.data;
  },

  /**
   * Mengambil detail latensi dan koneksi pool database SQL Server & MySQL
   * Endpoint: GET /health/db
   */
  async getDbHealth(): Promise<DbHealthResponse> {
    const response = await apiClient.get<DbHealthResponse>('/health/db');
    return response.data;
  },
};

export default healthService;

