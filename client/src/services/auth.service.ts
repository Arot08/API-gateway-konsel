import apiClient from './api';
import type { AuthLoginResponse, AuthUser } from '@/types/auth.types';
import type { ApiResponse } from '@/types/api.types';

export const authService = {
  /**
   * Login pengguna internal dashboard
   * Endpoint: POST /api/v1/auth/login
   */
  async login(identifier: string, password: string): Promise<AuthLoginResponse> {
    const response = await apiClient.post<AuthLoginResponse>('/api/v1/auth/login', {
      identifier: identifier.trim(),
      password,
    });
    return response.data;
  },

  /**
   * Rotasi sesi refresh token
   * Endpoint: POST /api/v1/auth/refresh
   */
  async refresh(refreshToken: string): Promise<AuthLoginResponse> {
    const response = await apiClient.post<AuthLoginResponse>('/api/v1/auth/refresh', {
      refreshToken,
    });
    return response.data;
  },

  /**
   * Logout dan mencabut sesi refresh token aktif
   * Endpoint: POST /api/v1/auth/logout
   */
  async logout(refreshToken?: string): Promise<ApiResponse<{ success: boolean }>> {
    const response = await apiClient.post<ApiResponse<{ success: boolean }>>('/api/v1/auth/logout', {
      refreshToken,
    });
    return response.data;
  },

  /**
   * Mengambil profil dan permissions user aktif
   * Endpoint: GET /api/v1/auth/me
   */
  async getProfile(): Promise<ApiResponse<AuthUser>> {
    const response = await apiClient.get<ApiResponse<AuthUser>>('/api/v1/auth/me');
    return response.data;
  },
};

export default authService;

