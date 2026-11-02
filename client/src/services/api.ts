import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error?: string;
  detail?: string;
}

const baseURL = import.meta.env.VITE_API_BASE_URL || '';
const timeout = Number(import.meta.env.VITE_API_TIMEOUT) || 15000;

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  timeout,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request Interceptor: Menambahkan Bearer Token jika tersedia
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  },
);

// Response Interceptor: Menormalisasi error HTTP & menangani unauthenticated (401)
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    if (error.response) {
      const { status, data } = error.response;

      // Tangani sesi kedaluwarsa / 401
      if (status === 401) {
        // Hapus token lokal jika bukan saat request login
        const isAuthRequest = error.config?.url?.includes('/api/v1/auth/login');
        if (!isAuthRequest) {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('auth_user');
          // Jangan lakukan window.location.href paksa di sini agar transisi UI ditangani router
        }
      }

      const normalizedError: ApiErrorResponse = {
        statusCode: data?.statusCode || status,
        message:
          data?.message ||
          (status === 401
            ? 'Sesi autentikasi Anda telah berakhir. Silakan login kembali.'
            : status === 403
              ? 'Anda tidak memiliki hak akses untuk tindakan ini.'
              : status === 404
                ? 'Data atau endpoint yang dituju tidak ditemukan.'
                : status >= 500
                  ? 'Terjadi kendala pada server backend.'
                  : 'Terjadi kesalahan pada permintaan.'),
        error: data?.error,
        detail: data?.detail,
      };

      return Promise.reject(normalizedError);
    }

    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      return Promise.reject({
        statusCode: 408,
        message: 'Permintaan melebihi batas waktu (Request Timeout). Periksa koneksi backend.',
      } as ApiErrorResponse);
    }

    return Promise.reject({
      statusCode: 0,
      message: 'Tidak dapat terhubung ke server API Gateway. Pastikan server aktif.',
    } as ApiErrorResponse);
  },
);

export default apiClient;

