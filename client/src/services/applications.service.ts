import apiClient from './api';
import type {
  ClientApplication,
  CreateApplicationPayload,
  RegisterAppResponseData,
  ClientAppIp,
  ClientAppVillageAccess,
} from '@/types/application.types';
import type { ApiResponse } from '@/types/api.types';

export const applicationsService = {
  /**
   * Mendaftarkan aplikasi eksternal baru
   * Endpoint: POST /api/v1/applications
   */
  async registerApplication(
    payload: CreateApplicationPayload,
  ): Promise<ApiResponse<RegisterAppResponseData>> {
    const response = await apiClient.post<ApiResponse<RegisterAppResponseData>>(
      '/api/v1/applications',
      payload,
    );
    return response.data;
  },

  /**
   * Mengambil daftar seluruh aplikasi terdaftar (Admin)
   * Endpoint: GET /api/v1/applications
   */
  async getApplications(): Promise<ApiResponse<ClientApplication[]>> {
    const response = await apiClient.get<ApiResponse<ClientApplication[]>>('/api/v1/applications');
    return response.data;
  },

  /**
   * Mengambil detail satu aplikasi eksternal
   * Endpoint: GET /api/v1/applications/:id
   */
  async getApplicationById(id: string): Promise<ApiResponse<ClientApplication>> {
    const response = await apiClient.get<ApiResponse<ClientApplication>>(
      `/api/v1/applications/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  /**
   * Mengubah status persetujuan aplikasi (APPROVED, REJECTED, SUSPENDED)
   * Endpoint: PATCH /api/v1/applications/:id/status
   */
  async updateStatus(
    id: string,
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
  ): Promise<ApiResponse<ClientApplication>> {
    const response = await apiClient.patch<ApiResponse<ClientApplication>>(
      `/api/v1/applications/${encodeURIComponent(id)}/status`,
      { status },
    );
    return response.data;
  },

  /**
   * Menambahkan alamat IP ke daftar whitelist aplikasi
   * Endpoint: POST /api/v1/applications/:id/whitelists
   */
  async addIpWhitelist(
    id: string,
    ipAddress: string,
    description?: string,
  ): Promise<ApiResponse<ClientAppIp>> {
    const response = await apiClient.post<ApiResponse<ClientAppIp>>(
      `/api/v1/applications/${encodeURIComponent(id)}/whitelists`,
      {
        ipAddress: ipAddress.trim(),
        description: description?.trim() || 'Ditambahkan via Dashboard',
      },
    );
    return response.data;
  },

  /**
   * Menambahkan otorisasi kode desa ke aplikasi
   * Endpoint: POST /api/v1/applications/:id/villages
   */
  async addVillageAccess(
    id: string,
    villageCode: string,
  ): Promise<ApiResponse<ClientAppVillageAccess>> {
    const response = await apiClient.post<ApiResponse<ClientAppVillageAccess>>(
      `/api/v1/applications/${encodeURIComponent(id)}/villages`,
      {
        villageCode: villageCode.trim(),
      },
    );
    return response.data;
  },
};

export default applicationsService;

