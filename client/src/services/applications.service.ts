import apiClient from './api';
import type {
  ClientApplication,
  CreateApplicationPayload,
  UpdateApplicationPayload,
  RegisterAppResponseData,
  ClientAppIp,
  GatewayApiDefinition,
} from '@/types/application.types';
import { GATEWAY_API_CATALOG } from '@/types/application.types';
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
   * Memperbarui metadata aplikasi eksternal (nama, organisasi, rate limit)
   * Endpoint: PATCH /api/v1/applications/:id
   */
  async updateApplication(
    id: string,
    payload: UpdateApplicationPayload,
  ): Promise<ApiResponse<ClientApplication>> {
    const response = await apiClient.patch<ApiResponse<ClientApplication>>(
      `/api/v1/applications/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data;
  },

  /**
   * Menghapus aplikasi eksternal
   * Endpoint: DELETE /api/v1/applications/:id
   */
  async deleteApplication(id: string): Promise<ApiResponse<void>> {
    const response = await apiClient.delete<ApiResponse<void>>(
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
   * Mengedit/memperbarui alamat IP whitelist aplikasi
   * Endpoint: PUT /api/v1/applications/:id/whitelists/:ipId
   */
  async updateIpWhitelist(
    id: string,
    ipId: number,
    ipAddress: string,
    description?: string,
  ): Promise<ApiResponse<ClientAppIp>> {
    const response = await apiClient.put<ApiResponse<ClientAppIp>>(
      `/api/v1/applications/${encodeURIComponent(id)}/whitelists/${encodeURIComponent(String(ipId))}`,
      {
        ipAddress: ipAddress.trim(),
        description: description?.trim() || '',
      },
    );
    return response.data;
  },

  /**
   * Menghapus satu alamat IP dari whitelist aplikasi
   * Endpoint: DELETE /api/v1/applications/:id/whitelists/:ipId
   */
  async deleteIpWhitelist(
    id: string,
    ipId: number,
  ): Promise<ApiResponse<any>> {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/api/v1/applications/${encodeURIComponent(id)}/whitelists/${encodeURIComponent(String(ipId))}`,
    );
    return response.data;
  },

  /**
   * Mengedit/memperbarui seluruh daftar otorisasi desa aplikasi (sinkronisasi penuh)
   * Endpoint: PUT /api/v1/applications/:id/villages
   */
  async updateVillageAccess(
    id: string,
    villageCodes: string[],
  ): Promise<ApiResponse<any>> {
    const response = await apiClient.put<ApiResponse<any>>(
      `/api/v1/applications/${encodeURIComponent(id)}/villages`,
      {
        villageCodes: villageCodes.map((v) => v.trim()).filter(Boolean),
      },
    );
    return response.data;
  },

  /**
   * Mencabut satu otorisasi kode desa dari aplikasi
   * Endpoint: DELETE /api/v1/applications/:id/villages/:villageCode
   */
  async deleteVillageAccess(
    id: string,
    villageCode: string,
  ): Promise<ApiResponse<any>> {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/api/v1/applications/${encodeURIComponent(id)}/villages/${encodeURIComponent(villageCode)}`,
    );
    return response.data;
  },

  /**
   * Membuka/mendekripsi Client Secret utuh (khusus SUPER_ADMIN)
   * Endpoint: GET /api/v1/applications/:id/reveal-secret
   */
  async revealClientSecret(
    id: string,
  ): Promise<ApiResponse<{ id: string; clientId: string; secretPrefix: string; clientSecret: string }>> {
    const response = await apiClient.get<
      ApiResponse<{ id: string; clientId: string; secretPrefix: string; clientSecret: string }>
    >(`/api/v1/applications/${encodeURIComponent(id)}/reveal-secret`);
    return response.data;
  },

  /**
   * Merotasi Client Secret aplikasi secara aman (khusus SUPER_ADMIN)
   * Endpoint: POST /api/v1/applications/:id/rotate-secret
   */
  async rotateClientSecret(
    id: string,
  ): Promise<ApiResponse<{ id: string; clientId: string; secretPrefix: string; clientSecret: string; secretNotice: string }>> {
    const response = await apiClient.post<
      ApiResponse<{ id: string; clientId: string; secretPrefix: string; clientSecret: string; secretNotice: string }>
    >(`/api/v1/applications/${encodeURIComponent(id)}/rotate-secret`);
    return response.data;
  },

  /**
   * Memperbarui cakupan izin / scope API aplikasi eksternal
   * Endpoint: PUT /api/v1/applications/:id/scopes
   */
  async updateScopes(
    id: string,
    scopes: string[],
  ): Promise<ApiResponse<any>> {
    const response = await apiClient.put<ApiResponse<any>>(
      `/api/v1/applications/${encodeURIComponent(id)}/scopes`,
      { scopes },
    );
    return response.data;
  },

  /**
   * Mengambil katalog API Gateway langsung dari spesifikasi OpenAPI Swagger (/docs/siskeudes-json)
   */
  async getApiCatalogFromSwagger(): Promise<GatewayApiDefinition[]> {
    try {
      const response = await apiClient.get<any>('/docs/siskeudes-json');
      const openapi = response.data;
      if (!openapi || !openapi.paths) {
        return GATEWAY_API_CATALOG;
      }

      const catalog: GatewayApiDefinition[] = [];

      for (const [path, methods] of Object.entries<any>(openapi.paths)) {
        for (const [method, operation] of Object.entries<any>(methods)) {
          const lowerMethod = method.toLowerCase();
          if (['get', 'post', 'put', 'patch', 'delete'].includes(lowerMethod)) {
            const httpMethod = method.toUpperCase();
            const id = `swagger-${lowerMethod}-${path.replace(/[^a-zA-Z0-9]/g, '-')}`;

            // 1. Ekstraksi scope dari x-scopes OpenAPI extension atau security requirements
            let scope = '';
            if (Array.isArray(operation['x-scopes']) && operation['x-scopes'].length > 0) {
              scope = String(operation['x-scopes'][0]);
            } else if (Array.isArray(operation.security)) {
              for (const sec of operation.security) {
                if (sec && typeof sec === 'object') {
                  const secValues = sec['JWT-Auth'] || Object.values(sec)[0];
                  if (Array.isArray(secValues) && secValues.length > 0) {
                    scope = String(secValues[0]);
                    break;
                  }
                }
              }
            }

            // Fallback scope jika belum diannotasi secara eksplisit
            if (!scope) {
              if (path === '/siskeudes/api/v1/kecamatan' || path === '/siskeudes/api/v1/kecamatan/') {
                scope = 'siskeudes:kecamatan:read';
              } else if (path.includes('/kecamatan')) {
                scope = 'siskeudes:kecamatan-detail:read';
              } else if (path === '/siskeudes/api/v1/desa' || path === '/siskeudes/api/v1/desa/') {
                scope = 'siskeudes:desa:read';
              } else if (path.includes('/desa')) {
                scope = 'siskeudes:desa-detail:read';
              } else if (path.includes('/ref-kab-kota') || path.includes('/referensi')) {
                scope = 'siskeudes:referensi:read';
              } else {
                scope = 'siskeudes:general:read';
              }
            }

            const category =
              Array.isArray(operation.tags) && operation.tags.length > 0
                ? String(operation.tags[0])
                : 'Master Wilayah (SISKEUDES)';

            const name = operation.summary || `${httpMethod} ${path}`;
            const description = operation.description || operation.summary || `Layanan integrasi ${path}`;

            catalog.push({
              id,
              name,
              method: httpMethod as 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
              path,
              scope,
              category,
              description,
            });
          }
        }
      }

      return catalog.length > 0 ? catalog : GATEWAY_API_CATALOG;
    } catch (error) {
      console.warn('Gagal memuat katalog Swagger, menggunakan fallback lokal:', error);
      return GATEWAY_API_CATALOG;
    }
  },
};

export default applicationsService;

