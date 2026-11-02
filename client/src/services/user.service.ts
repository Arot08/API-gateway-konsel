import apiClient from './api';
import type {
  CreateRolePayload,
  CreateUserPayload,
  PermissionItem,
  RoleItem,
  UpdateRolePayload,
  UpdateUserPayload,
  UserItem,
} from '@/types/user.types';
import type { ApiResponse } from '@/types/api.types';

export const userService = {
  /**
   * Mengambil daftar pengguna portal
   * Endpoint: GET /api/v1/users
   */
  async getUsers(params?: { search?: string; role?: string }): Promise<UserItem[]> {
    const response = await apiClient.get<UserItem[]>('/api/v1/users', { params });
    return response.data;
  },

  /**
   * Mengambil detail satu pengguna
   * Endpoint: GET /api/v1/users/:id
   */
  async getUserById(id: string): Promise<UserItem> {
    const response = await apiClient.get<UserItem>(`/api/v1/users/${encodeURIComponent(id)}`);
    return response.data;
  },

  /**
   * Menambahkan pengguna baru
   * Endpoint: POST /api/v1/users
   */
  async createUser(payload: CreateUserPayload): Promise<ApiResponse<any>> {
    const response = await apiClient.post<ApiResponse<any>>('/api/v1/users', payload);
    return response.data;
  },

  /**
   * Memperbarui data pengguna
   * Endpoint: PATCH /api/v1/users/:id
   */
  async updateUser(id: string, payload: UpdateUserPayload): Promise<ApiResponse<any>> {
    const response = await apiClient.patch<ApiResponse<any>>(
      `/api/v1/users/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data;
  },

  /**
   * Mengubah status aktif/nonaktif pengguna
   * Endpoint: PATCH /api/v1/users/:id/status
   */
  async toggleStatus(id: string, isActive: boolean): Promise<ApiResponse<any>> {
    const response = await apiClient.patch<ApiResponse<any>>(
      `/api/v1/users/${encodeURIComponent(id)}/status`,
      { isActive },
    );
    return response.data;
  },

  /**
   * Menghapus akun pengguna
   * Endpoint: DELETE /api/v1/users/:id
   */
  async deleteUser(id: string): Promise<ApiResponse<any>> {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/api/v1/users/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  /**
   * Mengambil daftar seluruh peran (Roles) beserta izin menunya
   * Endpoint: GET /api/v1/roles
   */
  async getRoles(): Promise<RoleItem[]> {
    const response = await apiClient.get<RoleItem[]>('/api/v1/roles');
    return response.data;
  },

  /**
   * Menambah peran baru
   * Endpoint: POST /api/v1/roles
   */
  async createRole(payload: CreateRolePayload): Promise<ApiResponse<any>> {
    const response = await apiClient.post<ApiResponse<any>>('/api/v1/roles', payload);
    return response.data;
  },

  /**
   * Memperbarui peran dan hak akses menunya
   * Endpoint: PUT /api/v1/roles/:id
   */
  async updateRole(id: number, payload: UpdateRolePayload): Promise<ApiResponse<any>> {
    const response = await apiClient.put<ApiResponse<any>>(`/api/v1/roles/${id}`, payload);
    return response.data;
  },

  /**
   * Menghapus peran kustom
   * Endpoint: DELETE /api/v1/roles/:id
   */
  async deleteRole(id: number): Promise<ApiResponse<any>> {
    const response = await apiClient.delete<ApiResponse<any>>(`/api/v1/roles/${id}`);
    return response.data;
  },

  /**
   * Mengambil seluruh master permission sistem
   * Endpoint: GET /api/v1/permissions
   */
  async getPermissions(): Promise<PermissionItem[]> {
    const response = await apiClient.get<PermissionItem[]>('/api/v1/permissions');
    return response.data;
  },
};

