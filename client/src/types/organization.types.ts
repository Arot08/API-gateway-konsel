export type OrganizationType = 'OPD' | 'KECAMATAN' | 'DESA' | 'EKSTERNAL';

export const ORGANIZATION_TYPES: Array<{ value: OrganizationType; label: string }> = [
  { value: 'OPD', label: 'OPD / Dinas' },
  { value: 'KECAMATAN', label: 'Kecamatan' },
  { value: 'DESA', label: 'Pemerintah Desa' },
  { value: 'EKSTERNAL', label: 'Pihak Eksternal / Mitra' },
];

export interface OrganizationOption {
  id: string;
  code: string;
  name: string;
  type: OrganizationType | string;
}

export interface OrganizationItem {
  id: string;
  code: string;
  name: string;
  type: OrganizationType | string;
  description: string | null;
  isActive: boolean;
  createdByUserId: string | null;
  createdBy?: {
    id: string;
    fullName: string;
    username: string | null;
  } | null;
  userCount: number;
  appCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationPayload {
  code: string;
  name: string;
  type?: OrganizationType;
  description?: string;
  isActive?: boolean;
}

export interface UpdateOrganizationPayload {
  code?: string;
  name?: string;
  type?: OrganizationType;
  description?: string;
  isActive?: boolean;
}
