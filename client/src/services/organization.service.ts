import apiClient from './api';
import type { ApiResponse } from '@/types/api.types';
import type {
  CreateOrganizationPayload,
  OrganizationItem,
  OrganizationOption,
  UpdateOrganizationPayload,
} from '@/types/organization.types';

export const organizationService = {
  async getOrganizations(params?: {
    search?: string;
    type?: string;
    isActive?: string;
  }): Promise<OrganizationItem[]> {
    const query: Record<string, string> = {};
    if (params?.search) query.search = params.search;
    if (params?.type) query.type = params.type;
    if (params?.isActive) query.isActive = params.isActive;

    const response = await apiClient.get<ApiResponse<OrganizationItem[]>>(
      '/api/v1/organizations',
      { params: query },
    );
    return response.data.data || [];
  },

  async getOptions(): Promise<OrganizationOption[]> {
    const response = await apiClient.get<ApiResponse<OrganizationOption[]>>(
      '/api/v1/organizations/options',
    );
    return response.data.data || [];
  },

  async createOrganization(
    payload: CreateOrganizationPayload,
  ): Promise<ApiResponse<OrganizationItem>> {
    const response = await apiClient.post<ApiResponse<OrganizationItem>>(
      '/api/v1/organizations',
      payload,
    );
    return response.data;
  },

  async updateOrganization(
    id: string,
    payload: UpdateOrganizationPayload,
  ): Promise<ApiResponse<OrganizationItem>> {
    const response = await apiClient.patch<ApiResponse<OrganizationItem>>(
      `/api/v1/organizations/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data;
  },

  async deleteOrganization(id: string): Promise<ApiResponse<void>> {
    const response = await apiClient.delete<ApiResponse<void>>(
      `/api/v1/organizations/${encodeURIComponent(id)}`,
    );
    return response.data;
  },
};

export default organizationService;
