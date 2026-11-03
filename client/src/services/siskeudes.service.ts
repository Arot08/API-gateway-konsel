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
   * Endpoint: GET /siskeudes/api/v1/kecamatan
   */
  async getKecamatan(search?: string): Promise<ApiListResponse<KecamatanItem>> {
    const params: Record<string, string> = {};
    if (search && search.trim()) {
      params.search = search.trim();
    }
    const response = await apiClient.get<ApiListResponse<KecamatanItem>>('/siskeudes/api/v1/kecamatan', {
      params,
    });
    return response.data;
  },

  /**
   * Mengambil detail satu kecamatan dan daftar desa di dalamnya
   * Endpoint: GET /siskeudes/api/v1/kecamatan/:kdKec
   */
  async getKecamatanByKode(kdKec: string): Promise<ApiResponse<KecamatanDetail>> {
    const response = await apiClient.get<ApiResponse<KecamatanDetail>>(
      `/siskeudes/api/v1/kecamatan/${encodeURIComponent(kdKec)}`,
    );
    return response.data;
  },

  /**
   * Mengambil daftar master desa dengan filter kecamatan, pencarian, dan profil
   * Endpoint: GET /siskeudes/api/v1/desa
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

    const response = await apiClient.get<ApiListResponse<DesaItem>>('/siskeudes/api/v1/desa', { params });
    return response.data;
  },

  /**
   * Mengambil detail lengkap desa beserta profil aparatur pemerintahan desa
   * Endpoint: GET /siskeudes/api/v1/desa/:kdDesa
   */
  async getDesaByKode(kdDesa: string): Promise<ApiResponse<DesaItem>> {
    const response = await apiClient.get<ApiResponse<DesaItem>>(
      `/siskeudes/api/v1/desa/${encodeURIComponent(kdDesa)}`,
    );
    return response.data;
  },

  /**
   * Mengambil data referensi kabupaten/kota
   * Endpoint: GET /siskeudes/api/v1/ref-kab-kota
   */
  async getRefKabKota(): Promise<ApiListResponse<RefKabKota>> {
    const response = await apiClient.get<ApiListResponse<RefKabKota>>('/siskeudes/api/v1/ref-kab-kota');
    return response.data;
  },
};

export default siskeudesService;

