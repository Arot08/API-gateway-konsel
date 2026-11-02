import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  REQUIRE_VILLAGE_KEY,
  VillageAccessOptions,
} from '../decorators/require-village.decorator.js';
import { isVillageAuthorized, normalizeVillageCode } from '../utils/village.util.js';

@Injectable()
export class VillageAccessGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<VillageAccessOptions>(
      REQUIRE_VILLAGE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const actor = request.user;

    // Jika pengguna dashboard (misal admin kabupaten), izinkan akses penuh
    if (actor?.type === 'DASHBOARD_USER') {
      return true;
    }

    // Jika aplikasi eksternal
    if (actor?.type === 'EXTERNAL_APP') {
      const allowedVillages: string[] = actor.allowedVillages || [];

      // Ambil kode desa dari URL param atau Query
      const paramName = options.paramName || 'kdDesa';
      const queryName = options.queryName || 'kd_desa';

      const requestedCode =
        request.params?.[paramName] ||
        request.params?.kdDesa ||
        request.query?.[queryName] ||
        request.query?.kd_desa ||
        request.body?.[paramName] ||
        request.body?.[queryName];

      if (requestedCode) {
        const cleanRequested = normalizeVillageCode(requestedCode);
        const authorized = isVillageAuthorized(cleanRequested, allowedVillages);

        if (!authorized) {
          throw new ForbiddenException(
            `Akses ditolak. Aplikasi Anda tidak memiliki wewenang mengakses data desa '${requestedCode}'.`,
          );
        }
      }

      // Sematkan normalized allowed villages ke request untuk kebutuhan filter kueri
      request.allowedVillages = allowedVillages.map(normalizeVillageCode);
      return true;
    }

    return true;
  }
}

