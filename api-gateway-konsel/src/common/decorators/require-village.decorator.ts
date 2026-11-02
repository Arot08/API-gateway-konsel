import { SetMetadata } from '@nestjs/common';

export const REQUIRE_VILLAGE_KEY = 'requireVillage';

export interface VillageAccessOptions {
  paramName?: string; // nama param di URL, default 'kdDesa'
  queryName?: string; // nama query di URL, default 'kd_desa'
}

export const RequireVillageAccess = (options?: VillageAccessOptions) =>
  SetMetadata(REQUIRE_VILLAGE_KEY, options || { paramName: 'kdDesa', queryName: 'kd_desa' });

