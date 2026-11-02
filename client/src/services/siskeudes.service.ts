import apiClient from './api';
import type {
  KecamatanItem,
  KecamatanDetail,
  DesaItem,
  DesaFilterParams,
  RefKabKota,
} from '@/types/siskeudes.types';
import type { ApiListResponse, ApiResponse } from '@/types/api.types';

export const siskeudesService = {
  /**
   * Mengambil daftar master 25 kecamatan di Konawe Selatan
   * Endpoint: GET /api/kecamatan
   */
  async getKecamatan(search?: string): Promise<ApiListResponse<KecamatanItem>> {
    const params: Record<string, string> = {};
    if (search && search.trim()) {
      params.search = search.trim();
    }
    const response = await apiClient.get<ApiListResponse<KecamatanItem>>('/api/kecamatan', {
      params,
    });
    return response.data;
  },

  /**
   * Mengambil detail satu kecamatan dan daftar desa di dalamnya
   * Endpoint: GET /api/kecamatan/:kdKec
   */
  async getKecamatanByKode(kdKec: string): Promise<ApiResponse<KecamatanDetail>> {
    const response = await apiClient.get<ApiResponse<KecamatanDetail>>(
      `/api/kecamatan/${encodeURIComponent(kdKec)}`,
    );
    return response.data;
  },

  /**
   * Mengambil daftar master desa dengan filter kecamatan, pencarian, dan profil
   * Endpoint: GET /api/desa
   */
  async getDesa(filterParams?: DesaFilterParams): Promise<ApiListResponse<DesaItem>> {
    const params: Record<string, any> = {};
    if (filterParams?.kd_kec) {
      params.kd_kec = filterParams.kd_kec.trim();
    }
    if (filterParams?.search) {
      params.search = filterParams.search.trim();
    }
    if (filterParams?.include_profil !== undefined) {
      params.include_profil = filterParams.include_profil;
    }

    const response = await apiClient.get<ApiListResponse<DesaItem>>('/api/desa', { params });
    return response.data;
  },

  /**
   * Mengambil detail lengkap desa beserta profil aparatur pemerintahan desa
   * Endpoint: GET /api/desa/:kdDesa
   */
  async getDesaByKode(kdDesa: string): Promise<ApiResponse<DesaItem>> {
    const response = await apiClient.get<ApiResponse<DesaItem>>(
      `/api/desa/${encodeURIComponent(kdDesa)}`,
    );
    return response.data;
  },

  /**
   * Mengambil data referensi kabupaten/kota
   * Endpoint: GET /api/ref-kab-kota
   */
  async getRefKabKota(): Promise<ApiListResponse<RefKabKota>> {
    const response = await apiClient.get<ApiListResponse<RefKabKota>>('/api/ref-kab-kota');
    return response.data;
  },
};

export default siskeudesService;

