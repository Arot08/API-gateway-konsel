import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { IsIpOrCidrConstraint } from '../../modules/application/dto/add-ip.dto.js';
import { AuthService } from '../../modules/auth/auth.service.js';
import {
  assertRecordScope,
  buildOwnershipWhere,
  resolveScope,
  type AuthenticatedDashboardUser,
} from '../utils/permission-scope.util.js';
import {
  decryptClientSecret,
  encryptClientSecret,
  isEncryptedSecret,
} from '../utils/secret-crypto.util.js';
import { VillageAccessGuard } from './village-access.guard.js';

function createMockContext(request: Record<string, any>) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as any;
}

describe('Security Hardening Verification', () => {
  describe('VillageAccessGuard (IDOR / BOLA Protection)', () => {
    const reflector = new Reflector();
    const guard = new VillageAccessGuard(reflector);

    it('menolak permintaan jika tidak ada identitas actor (fail-closed)', () => {
      const ctx = createMockContext({ params: {}, query: {}, body: {} });
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('menolak aplikasi eksternal yang meminta desa di luar wewenangnya meski tanpa decorator eksplisit', () => {
      const req: any = {
        user: {
          type: 'EXTERNAL_APP',
          allowedVillages: ['01.2003'],
        },
        params: {},
        query: { kd_desa: '01.2006' },
        body: {},
      };
      const ctx = createMockContext(req);
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('mengizinkan aplikasi eksternal untuk desa berwenang dan menyematkan allowedVillages', () => {
      const req: any = {
        user: {
          type: 'EXTERNAL_APP',
          allowedVillages: ['01.2003.'],
        },
        params: {},
        query: { kd_desa: '01.2003' },
        body: {},
      };
      const ctx = createMockContext(req);
      expect(guard.canActivate(ctx)).toBe(true);
      expect(req.allowedVillages).toEqual(['01.2003']);
    });

    it('menolak HTTP Parameter Pollution (array kd_desa)', () => {
      const req: any = {
        user: {
          type: 'EXTERNAL_APP',
          allowedVillages: ['01.2003'],
        },
        params: {},
        query: { kd_desa: ['01.2003', '01.2006'] },
        body: {},
      };
      const ctx = createMockContext(req);
      expect(() => guard.canActivate(ctx)).toThrow(BadRequestException);
    });
  });

  describe('AuthService IP Whitelist Verification', () => {
    const authService = new AuthService({} as any, {} as any, {} as any);
    const checkIp = (clientIp: string | undefined, list: string[]) =>
      (authService as any).isIpWhitelisted(clientIp, list);

    it('TIDAK mengizinkan IP asing hanya karena 127.0.0.1 ada di whitelist', () => {
      expect(checkIp('203.0.113.50', ['127.0.0.1', '::1'])).toBe(false);
    });

    it('mengizinkan IP persis dan IPv4-mapped IPv6 yang terdaftar', () => {
      expect(checkIp('192.168.1.50', ['192.168.1.50'])).toBe(true);
      expect(checkIp('::ffff:192.168.1.50', ['192.168.1.50'])).toBe(true);
    });

    it('mendukung pencocokan subnet CIDR IPv4 dan menolak di luar subnet', () => {
      expect(checkIp('10.20.30.45', ['10.20.30.0/24'])).toBe(true);
      expect(checkIp('10.20.31.45', ['10.20.30.0/24'])).toBe(false);
    });

    it('bersifat fail-closed jika clientIp kosong atau tidak valid', () => {
      expect(checkIp(undefined, ['127.0.0.1'])).toBe(false);
      expect(checkIp('not-an-ip', ['127.0.0.1'])).toBe(false);
    });
  });

  describe('IsIpOrCidrConstraint DTO Validator', () => {
    const validator = new IsIpOrCidrConstraint();

    it('menerima IPv4, IPv6, dan CIDR valid serta menolak input sembarang', () => {
      expect(validator.validate('192.168.1.50')).toBe(true);
      expect(validator.validate('::1')).toBe(true);
      expect(validator.validate('10.0.0.0/24')).toBe(true);
      expect(validator.validate('2001:db8::/32')).toBe(true);
      expect(validator.validate('999.999.1.1')).toBe(false);
      expect(validator.validate('10.0.0.0/33')).toBe(false);
      expect(validator.validate('sembarang-string')).toBe(false);
    });
  });

  describe('AES-256-GCM Client Secret Encryption', () => {
    const testKey = 'a'.repeat(64);
    const sampleSecret = 'sec_4mW9xK2pL7qR1vT8nB5yC3zF6jH0dG';

    it('mengenkripsi dan mendekripsi Client Secret kembali utuh dengan IV acak', () => {
      const enc1 = encryptClientSecret(sampleSecret, testKey);
      const enc2 = encryptClientSecret(sampleSecret, testKey);

      expect(isEncryptedSecret(enc1)).toBe(true);
      expect(enc1).not.toBe(sampleSecret);
      expect(enc1).not.toBe(enc2); // IV harus unik setiap enkripsi
      expect(decryptClientSecret(enc1, testKey)).toBe(sampleSecret);
      expect(decryptClientSecret(enc2, testKey)).toBe(sampleSecret);
    });

    it('menolak dekripsi jika kunci salah atau ciphertext dimodifikasi', () => {
      const enc = encryptClientSecret(sampleSecret, testKey);
      const wrongKey = 'b'.repeat(64);
      expect(() => decryptClientSecret(enc, wrongKey)).toThrow();

      const tampered = `${enc.slice(0, -2)}AA`;
      expect(() => decryptClientSecret(tampered, testKey)).toThrow();
    });
  });

  describe('Granular 4-Scope RBAC (none / own / org / all)', () => {
    const userStaf: AuthenticatedDashboardUser = {
      id: 'user-1',
      type: 'DASHBOARD_USER',
      organizationId: 'org-dpmd',
      roles: ['STAF_OPD'],
      permissions: ['applications:read:own', 'applications:update:org'],
    };

    const userAdmin: AuthenticatedDashboardUser = {
      id: 'admin-1',
      type: 'DASHBOARD_USER',
      organizationId: null,
      roles: ['SUPER_ADMIN'],
      permissions: [],
    };

    it('menyelesaikan scope terpisah antara read, update, dan delete', () => {
      expect(resolveScope(userStaf, 'applications', 'read')).toBe('own');
      expect(resolveScope(userStaf, 'applications', 'update')).toBe('org');
      expect(resolveScope(userStaf, 'applications', 'delete')).toBe('none');
      expect(resolveScope(userAdmin, 'applications', 'delete')).toBe('all');
    });

    it('memastikan data lama (organizationId=null & createdByUserId=null) hanya bisa diakses scope all', () => {
      const legacyRecord = {
        id: 'app-legacy',
        organizationId: null,
        createdByUserId: null,
      };
      expect(() => assertRecordScope('own', userStaf, legacyRecord)).toThrow(
        ForbiddenException,
      );
      expect(() => assertRecordScope('org', userStaf, legacyRecord)).toThrow(
        ForbiddenException,
      );
      expect(() =>
        assertRecordScope('all', userAdmin, legacyRecord),
      ).not.toThrow();
    });

    it('memvalidasi akses milik sendiri (own) dan satu organisasi (org) secara akurat', () => {
      const ownRec = { id: 'a1', organizationId: 'org-dpmd', createdByUserId: 'user-1' };
      const colleagueRec = { id: 'a2', organizationId: 'org-dpmd', createdByUserId: 'user-2' };
      const otherOrgRec = { id: 'a3', organizationId: 'org-bappeda', createdByUserId: 'user-3' };

      expect(() => assertRecordScope('own', userStaf, ownRec)).not.toThrow();
      expect(() => assertRecordScope('own', userStaf, colleagueRec)).toThrow(ForbiddenException);
      expect(() => assertRecordScope('org', userStaf, colleagueRec)).not.toThrow();
      expect(() => assertRecordScope('org', userStaf, otherOrgRec)).toThrow(ForbiddenException);
    });

    it('membangun Prisma where filter sesuai scope', () => {
      expect(buildOwnershipWhere('all', userAdmin)).toEqual({});
      expect(buildOwnershipWhere('org', userStaf)).toEqual({ organizationId: 'org-dpmd' });
      expect(buildOwnershipWhere('own', userStaf)).toEqual({ createdByUserId: 'user-1' });
      expect(() => buildOwnershipWhere('none', userStaf)).toThrow(ForbiddenException);
    });
  });
});
