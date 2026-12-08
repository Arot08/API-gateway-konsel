import {
  BadRequestException,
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
    const options =
      this.reflector.getAllAndOverride<VillageAccessOptions>(
        REQUIRE_VILLAGE_KEY,
        [context.getHandler(), context.getClass()],
      ) || { paramName: 'kdDesa', queryName: 'kd_desa' };

    const request = context.switchToHttp().getRequest();
    const actor = request.user;

    if (!actor) {
      throw new ForbiddenException('Identitas kredensial tidak ditemukan');
    }

    // Jika pengguna dashboard (misal admin kabupaten), izinkan akses penuh
    if (actor.type === 'DASHBOARD_USER') {
      return true;
    }

    // Jika aplikasi eksternal, selalu tegakkan pembatasan desa (fail-closed)
    if (actor.type === 'EXTERNAL_APP') {
      const allowedVillages: string[] = Array.isArray(actor.allowedVillages)
        ? actor.allowedVillages
        : [];

      // Ambil kode desa dari URL param, Query, atau Body
      const paramName = options.paramName || 'kdDesa';
      const queryName = options.queryName || 'kd_desa';

      const requestedCode =
        request.params?.[paramName] ??
        request.params?.kdDesa ??
        request.query?.[queryName] ??
        request.query?.kd_desa ??
        request.body?.[paramName] ??
        request.body?.[queryName];

      if (requestedCode !== undefined && requestedCode !== null && requestedCode !== '') {
        // Cegah HTTP Parameter Pollution (misal ?kd_desa=01.2003&kd_desa=01.2006)
        if (typeof requestedCode !== 'string') {
          throw new BadRequestException(
            'Parameter kode desa harus berupa string tunggal yang valid.',
          );
        }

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

    // Fail-closed untuk tipe aktor yang tidak dikenali
    throw new ForbiddenException('Tipe identitas akses tidak dikenali.');
  }
}

