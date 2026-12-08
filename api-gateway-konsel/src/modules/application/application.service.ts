import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import {
  assertRecordScope,
  buildOwnershipWhere,
  hasActionPermission,
  isSuperAdmin,
  resolveBestScope,
  resolveScope,
  type AuthenticatedDashboardUser,
} from '../../common/utils/permission-scope.util.js';
import {
  decryptClientSecret,
  encryptClientSecret,
  isEncryptedSecret,
} from '../../common/utils/secret-crypto.util.js';
import { normalizeVillageCode } from '../../common/utils/village.util.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AddIpWhitelistDto, UpdateIpWhitelistDto } from './dto/add-ip.dto.js';
import { UpdateVillageAccessDto } from './dto/add-village.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';
import { UpdateApplicationScopesDto } from './dto/update-scopes.dto.js';
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Mendapatkan kunci enkripsi AES-256-GCM untuk penyimpanan Client Secret
   */
  private getEncryptionKey(): string {
    const key =
      this.configService.get<string>('CLIENT_SECRET_ENCRYPTION_KEY')?.trim() ||
      process.env.CLIENT_SECRET_ENCRYPTION_KEY?.trim();

    if (key) {
      return key;
    }

    const jwtFallback =
      this.configService.get<string>('JWT_SECRET')?.trim() ||
      process.env.JWT_SECRET?.trim();
    if (jwtFallback) {
      this.logger.warn(
        'CLIENT_SECRET_ENCRYPTION_KEY belum diatur di .env; menggunakan turunan kunci dari JWT_SECRET. Disarankan mengatur CLIENT_SECRET_ENCRYPTION_KEY tersendiri.',
      );
      return jwtFallback;
    }

    throw new InternalServerErrorException(
      'Kunci enkripsi CLIENT_SECRET_ENCRYPTION_KEY belum dikonfigurasi.',
    );
  }

  /**
   * Mendaftarkan aplikasi eksternal baru (Default Status: PENDING)
   */
  async registerApplication(
    dto: CreateApplicationDto,
    actor?: AuthenticatedDashboardUser | null,
  ) {
    // Jika dipanggil oleh pengguna dashboard yang login, cek izin applications:create
    if (actor && actor.type === 'DASHBOARD_USER') {
      if (!hasActionPermission(actor, 'applications:create')) {
        throw new ForbiddenException(
          'Anda tidak memiliki izin untuk mendaftarkan aplikasi baru.',
        );
      }
    }

    // Generate Client ID unik (contoh: ksl_app_a1b2c3d4)
    const rawId = crypto.randomBytes(4).toString('hex');
    const clientId = `ksl_app_${rawId}`;

    // Generate Client Secret acak berkekuatan tinggi (32 bytes base64url)
    const rawSecret = `sec_${crypto.randomBytes(24).toString('base64url')}`;
    const secretPrefix = rawSecret.slice(0, 7);

    // Hash secret dengan Bcrypt
    const clientSecretHash = await bcrypt.hash(rawSecret, 10);

    // Normalisasi kode desa yang diajukan (menghilangkan trailing dot)
    const normalizedVillages = Array.from(
      new Set((dto.villageCodes || []).map(normalizeVillageCode).filter(Boolean)),
    );

    // Larang permintaan akses wildcard (*) kecuali oleh user dengan scope 'all'
    const canAssignWildcard =
      actor &&
      actor.type === 'DASHBOARD_USER' &&
      resolveScope(actor, 'applications', 'read') === 'all';
    if (normalizedVillages.includes('*') && !canAssignWildcard) {
      throw new BadRequestException(
        'Akses wildcard (*) hanya dapat diberikan oleh administrator berwenang.',
      );
    }

    // Tentukan kepemilikan organisasi & pembuat
    let resolvedOrgId: string | null = null;
    let resolvedOrgName: string | null = dto.organization?.trim() || null;
    const createdByUserId =
      actor && actor.type === 'DASHBOARD_USER' ? actor.id : null;

    if (actor && actor.type === 'DASHBOARD_USER') {
      const canChooseAnyOrg =
        isSuperAdmin(actor) ||
        resolveScope(actor, 'applications', 'read') === 'all';

      const requestedOrgId = dto.organizationId?.trim() || null;
      if (canChooseAnyOrg && requestedOrgId) {
        const org = await this.prisma.organization.findUnique({
          where: { id: requestedOrgId },
        });
        if (!org) {
          throw new NotFoundException(
            `Organisasi dengan ID '${requestedOrgId}' tidak ditemukan`,
          );
        }
        resolvedOrgId = org.id;
        resolvedOrgName = org.name;
      } else if (actor.organizationId) {
        resolvedOrgId = actor.organizationId;
        resolvedOrgName = actor.organizationName || resolvedOrgName;
      }
    }

    // Cari permissions id untuk scopes yang diajukan
    const requestedScopes = dto.scopes || [];
    const permissions = await this.prisma.permission.findMany({
      where: { code: { in: requestedScopes } },
    });

    // Enkripsi Client Secret menggunakan AES-256-GCM
    const encryptedSecret = encryptClientSecret(
      rawSecret,
      this.getEncryptionKey(),
    );

    const app = await this.prisma.clientApp.create({
      data: {
        appName: dto.appName.trim(),
        organization: resolvedOrgName,
        organizationId: resolvedOrgId,
        createdByUserId,
        clientId,
        clientSecretHash,
        secretPrefix,
        clientSecret: encryptedSecret,
        status: 'PENDING',
        rateLimitPerMinute: dto.rateLimitPerMinute || 60,
        villageAccess: {
          create: normalizedVillages.map((kdDesa) => ({
            kdDesa,
          })),
        },
        scopes: {
          create: permissions.map((p) => ({
            permissionId: p.id,
          })),
        },
        ipWhitelists: {
          create: (dto.whitelistedIps || []).map((ipAddress) => ({
            ipAddress: ipAddress.trim(),
            description: 'Inisialisasi registrasi',
          })),
        },
      },
      include: {
        org: { select: { id: true, code: true, name: true, type: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
        villageAccess: true,
        scopes: {
          include: {
            permission: true,
          },
        },
        ipWhitelists: true,
      },
    });

    this.logger.log(
      `Aplikasi baru didaftarkan: '${app.appName}' (${app.clientId}) status PENDING`,
    );

    return {
      statusCode: 201,
      message:
        'Aplikasi berhasil didaftarkan. Status saat ini PENDING dan memerlukan persetujuan Admin Dashboard sebelum token dapat diterbitkan.',
      data: {
        id: app.id,
        appName: app.appName,
        organization: app.org?.name || app.organization,
        organizationId: app.organizationId,
        org: app.org,
        createdByUserId: app.createdByUserId,
        createdBy: app.createdBy,
        status: app.status,
        clientId: app.clientId,
        clientSecret: rawSecret,
        secretNotice:
          'PENTING: Simpan client_secret ini sekarang. Secret tersimpan terenkripsi AES-256-GCM di database.',
        rateLimitPerMinute: app.rateLimitPerMinute,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        scopes: app.scopes.map((s) => s.permission.code),
        whitelistedIps: app.ipWhitelists.map((ip) => ip.ipAddress),
        createdAt: app.createdAt,
      },
    };
  }

  /**
   * Menampilkan daftar aplikasi sesuai cakupan scope user (own / org / all)
   */
  async listApplications(actor: AuthenticatedDashboardUser) {
    const scope = resolveBestScope(actor, [
      ['applications', 'read'],
      ['whitelist', 'read'],
      ['credentials', 'read'],
    ]);
    const where = buildOwnershipWhere(scope, actor);

    const apps = await this.prisma.clientApp.findMany({
      where,
      include: {
        org: { select: { id: true, code: true, name: true, type: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
        villageAccess: true,
        scopes: {
          include: {
            permission: true,
          },
        },
        ipWhitelists: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      statusCode: 200,
      total: apps.length,
      scope,
      data: apps.map((app) => ({
        id: app.id,
        appName: app.appName,
        organization: app.org?.name || app.organization,
        organizationId: app.organizationId,
        org: app.org,
        createdByUserId: app.createdByUserId,
        createdBy: app.createdBy,
        clientId: app.clientId,
        secretPrefix: app.secretPrefix,
        maskedSecret: `${app.secretPrefix}************************`,
        canRevealSecret: Boolean(app.clientSecret),
        status: app.status,
        rateLimitPerMinute: app.rateLimitPerMinute,
        totalVillages: app.villageAccess.length,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        villageAccess: app.villageAccess,
        scopes: app.scopes.map((s) => s.permission.code),
        whitelistedIps: app.ipWhitelists.map((ip) => ip.ipAddress),
        ipWhitelists: app.ipWhitelists,
        createdAt: app.createdAt,
      })),
    };
  }

  /**
   * Mendapatkan detail satu aplikasi (dengan verifikasi scope own/org/all)
   */
  async getApplicationById(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveBestScope(actor, [
      ['applications', 'read'],
      ['whitelist', 'read'],
      ['credentials', 'read'],
    ]);

    const app = await this.prisma.clientApp.findUnique({
      where: { id },
      include: {
        org: { select: { id: true, code: true, name: true, type: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
        villageAccess: true,
        scopes: {
          include: {
            permission: true,
          },
        },
        ipWhitelists: true,
      },
    });

    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, { actionLabel: 'melihat' });

    return {
      statusCode: 200,
      data: {
        id: app.id,
        appName: app.appName,
        organization: app.org?.name || app.organization,
        organizationId: app.organizationId,
        org: app.org,
        createdByUserId: app.createdByUserId,
        createdBy: app.createdBy,
        clientId: app.clientId,
        secretPrefix: app.secretPrefix,
        maskedSecret: `${app.secretPrefix}************************`,
        canRevealSecret: Boolean(app.clientSecret),
        status: app.status,
        rateLimitPerMinute: app.rateLimitPerMinute,
        villageAccess: app.villageAccess,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        scopes: app.scopes,
        scopeCodes: app.scopes.map((s) => s.permission.code),
        ipWhitelists: app.ipWhitelists,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      },
    };
  }

  /**
   * Memperbarui metadata aplikasi (nama, organisasi, rate limit)
   */
  async updateApplication(
    id: string,
    dto: UpdateApplicationDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'applications', 'update');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, { actionLabel: 'mengubah' });

    const updateData: Record<string, any> = {};
    if (dto.appName !== undefined) updateData.appName = dto.appName.trim();
    if (dto.rateLimitPerMinute !== undefined) {
      updateData.rateLimitPerMinute = dto.rateLimitPerMinute;
    }

    if (dto.organizationId !== undefined) {
      if (dto.organizationId === null || dto.organizationId === '') {
        if (scope !== 'all') {
          throw new ForbiddenException(
            'Anda tidak dapat melepas kepemilikan organisasi aplikasi ini.',
          );
        }
        updateData.organizationId = null;
        if (dto.organization !== undefined) {
          updateData.organization = dto.organization.trim() || null;
        }
      } else {
        if (scope !== 'all' && dto.organizationId !== actor.organizationId) {
          throw new ForbiddenException(
            'Anda tidak dapat memindahkan aplikasi ke organisasi lain.',
          );
        }
        const org = await this.prisma.organization.findUnique({
          where: { id: dto.organizationId },
        });
        if (!org) {
          throw new NotFoundException(
            `Organisasi dengan ID '${dto.organizationId}' tidak ditemukan`,
          );
        }
        updateData.organizationId = org.id;
        updateData.organization = org.name;
      }
    } else if (dto.organization !== undefined) {
      updateData.organization = dto.organization.trim() || null;
    }

    const updated = await this.prisma.clientApp.update({
      where: { id },
      data: updateData,
      include: {
        org: { select: { id: true, code: true, name: true, type: true } },
      },
    });

    return {
      statusCode: 200,
      message: `Aplikasi '${updated.appName}' berhasil diperbarui`,
      data: {
        id: updated.id,
        appName: updated.appName,
        organization: updated.org?.name || updated.organization,
        organizationId: updated.organizationId,
        org: updated.org,
        rateLimitPerMinute: updated.rateLimitPerMinute,
        updatedAt: updated.updatedAt,
      },
    };
  }

  /**
   * Menghapus aplikasi eksternal sesuai scope delete (own/org/all)
   */
  async deleteApplication(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'applications', 'delete');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, { actionLabel: 'menghapus' });

    await this.prisma.clientApp.delete({ where: { id } });

    this.logger.log(
      `Aplikasi '${app.appName}' (${app.clientId}) dihapus oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 200,
      message: `Aplikasi '${app.appName}' berhasil dihapus`,
    };
  }

  /**
   * Membuka/mendekripsi Client Secret utuh sesuai scope credentials:reveal (own/org/all)
   */
  async revealClientSecret(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'credentials', 'reveal');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, { actionLabel: 'membuka secret' });

    if (!app.clientSecret) {
      throw new NotFoundException(
        'Client Secret tidak tersedia untuk aplikasi ini. Gunakan tombol Rotasi Secret untuk menerbitkan secret baru yang terenkripsi.',
      );
    }

    const encKey = this.getEncryptionKey();
    let plaintextSecret: string;

    if (isEncryptedSecret(app.clientSecret)) {
      try {
        plaintextSecret = decryptClientSecret(app.clientSecret, encKey);
      } catch (err) {
        this.logger.error(
          `Gagal mendekripsi Client Secret untuk aplikasi '${app.clientId}': ${err instanceof Error ? err.message : err}`,
        );
        throw new InternalServerErrorException(
          'Gagal mendekripsi Client Secret. Periksa kecocokan CLIENT_SECRET_ENCRYPTION_KEY atau lakukan Rotasi Secret.',
        );
      }
    } else {
      const matchesHash = await bcrypt.compare(
        app.clientSecret,
        app.clientSecretHash,
      );
      if (!matchesHash) {
        throw new NotFoundException(
          'Client Secret tersimpan tidak cocok dengan hash. Silakan lakukan Rotasi Secret.',
        );
      }
      plaintextSecret = app.clientSecret;
      const upgradedCiphertext = encryptClientSecret(plaintextSecret, encKey);
      await this.prisma.clientApp.update({
        where: { id },
        data: { clientSecret: upgradedCiphertext },
      });
      this.logger.log(
        `Client Secret legacy untuk aplikasi '${app.clientId}' otomatis dienkripsi ulang dengan AES-256-GCM.`,
      );
    }

    this.logger.log(
      `[AUDIT] Client Secret aplikasi '${app.appName}' (${app.clientId}) diakses oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 200,
      message: 'Client Secret berhasil dibuka',
      data: {
        id: app.id,
        clientId: app.clientId,
        secretPrefix: app.secretPrefix,
        clientSecret: plaintextSecret,
      },
    };
  }

  /**
   * Merotasi Client Secret aplikasi sesuai scope credentials:rotate (own/org/all)
   */
  async rotateClientSecret(id: string, actor: AuthenticatedDashboardUser) {
    const scope = resolveScope(actor, 'credentials', 'rotate');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, { actionLabel: 'merotasi secret' });

    const rawSecret = `sec_${crypto.randomBytes(24).toString('base64url')}`;
    const secretPrefix = rawSecret.slice(0, 7);
    const clientSecretHash = await bcrypt.hash(rawSecret, 10);
    const encryptedSecret = encryptClientSecret(
      rawSecret,
      this.getEncryptionKey(),
    );

    await this.prisma.clientApp.update({
      where: { id },
      data: {
        clientSecretHash,
        secretPrefix,
        clientSecret: encryptedSecret,
      },
    });

    this.logger.log(
      `Client Secret untuk aplikasi '${app.appName}' (${app.clientId}) dirotasi oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 200,
      message:
        'Client Secret berhasil dirotasi. Secret baru telah disimpan terenkripsi.',
      data: {
        id: app.id,
        clientId: app.clientId,
        secretPrefix,
        clientSecret: rawSecret,
        secretNotice:
          'Secret lama sudah tidak berlaku. Secret baru tersimpan terenkripsi AES-256-GCM.',
      },
    };
  }

  /**
   * Mengubah status persetujuan aplikasi (APPROVED, REJECTED, SUSPENDED)
   */
  async updateStatus(
    id: string,
    dto: UpdateApplicationStatusDto,
    actor: AuthenticatedDashboardUser,
  ) {
    if (!hasActionPermission(actor, 'applications:approve')) {
      throw new ForbiddenException(
        'Anda tidak memiliki izin untuk mengubah status persetujuan aplikasi.',
      );
    }

    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    const updated = await this.prisma.clientApp.update({
      where: { id },
      data: { status: dto.status },
    });

    this.logger.log(
      `Status aplikasi '${app.appName}' diubah menjadi '${dto.status}' oleh ${actor.username || actor.id}`,
    );

    return {
      statusCode: 200,
      message: `Status aplikasi berhasil diperbarui menjadi ${dto.status}`,
      data: {
        id: updated.id,
        appName: updated.appName,
        status: updated.status,
        updatedAt: updated.updatedAt,
      },
    };
  }

  /**
   * Menambahkan IP Whitelist ke aplikasi
   */
  async addIpWhitelist(
    id: string,
    dto: AddIpWhitelistDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'whitelist', 'create');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'menambah IP whitelist',
    });

    const cleanIp = dto.ipAddress.trim();
    const created = await this.prisma.clientAppIp.create({
      data: {
        clientAppId: id,
        ipAddress: cleanIp,
        description: dto.description || null,
      },
    });

    return {
      statusCode: 201,
      message: `Alamat IP '${cleanIp}' berhasil ditambahkan ke whitelist aplikasi`,
      data: created,
    };
  }

  /**
   * Mengedit/memperbarui IP Whitelist aplikasi
   */
  async updateIpWhitelist(
    id: string,
    ipId: number,
    dto: UpdateIpWhitelistDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'whitelist', 'update');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'mengubah IP whitelist',
    });

    const existingIp = await this.prisma.clientAppIp.findFirst({
      where: { id: ipId, clientAppId: id },
    });
    if (!existingIp) {
      throw new NotFoundException(
        `Data IP Whitelist dengan ID '${ipId}' tidak ditemukan pada aplikasi ini`,
      );
    }

    const cleanIp = dto.ipAddress.trim();
    const updated = await this.prisma.clientAppIp.update({
      where: { id: ipId },
      data: {
        ipAddress: cleanIp,
        description:
          dto.description !== undefined
            ? dto.description.trim()
            : existingIp.description,
      },
    });

    return {
      statusCode: 200,
      message: `Alamat IP '${cleanIp}' berhasil diperbarui`,
      data: updated,
    };
  }

  /**
   * Menghapus satu IP Whitelist dari aplikasi
   */
  async deleteIpWhitelist(
    id: string,
    ipId: number,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'whitelist', 'delete');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'menghapus IP whitelist',
    });

    const existingIp = await this.prisma.clientAppIp.findFirst({
      where: { id: ipId, clientAppId: id },
    });
    if (!existingIp) {
      throw new NotFoundException(
        `Data IP Whitelist dengan ID '${ipId}' tidak ditemukan pada aplikasi ini`,
      );
    }

    await this.prisma.clientAppIp.delete({
      where: { id: ipId },
    });

    return {
      statusCode: 200,
      message: `Alamat IP '${existingIp.ipAddress}' berhasil dihapus dari whitelist`,
    };
  }

  /**
   * Mengedit/memperbarui daftar otorisasi desa (sinkronisasi penuh: replace all)
   */
  async updateVillageAccess(
    id: string,
    dto: UpdateVillageAccessDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveBestScope(actor, [
      ['whitelist', 'update'],
      ['whitelist', 'create'],
    ]);
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'mengubah otorisasi desa',
    });

    const rawList = dto.villageCodes || [];
    const normalizedList = Array.from(
      new Set(rawList.map(normalizeVillageCode).filter(Boolean)),
    );

    if (normalizedList.includes('*') && scope !== 'all') {
      throw new ForbiddenException(
        'Hanya peran dengan cakupan Semua Data yang dapat menetapkan akses wildcard (*) desa.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.clientAppVillageAccess.deleteMany({
        where: { clientAppId: id },
      });

      if (normalizedList.length > 0) {
        await tx.clientAppVillageAccess.createMany({
          data: normalizedList.map((kdDesa) => ({
            clientAppId: id,
            kdDesa,
          })),
        });
      }
    });

    const allVillages = await this.prisma.clientAppVillageAccess.findMany({
      where: { clientAppId: id },
      orderBy: { kdDesa: 'asc' },
    });

    return {
      statusCode: 200,
      message: `Otorisasi desa berhasil diperbarui (${normalizedList.length} desa)`,
      totalAuthorizedVillages: allVillages.length,
      villageAccess: allVillages,
      allowedVillages: allVillages.map((v) => v.kdDesa),
    };
  }

  /**
   * Menghapus satu otorisasi kode desa dari aplikasi
   */
  async removeVillageAccess(
    id: string,
    villageCode: string,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveScope(actor, 'whitelist', 'delete');
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'mencabut otorisasi desa',
    });

    const cleanCode = normalizeVillageCode(villageCode);
    const deleteResult = await this.prisma.clientAppVillageAccess.deleteMany({
      where: {
        clientAppId: id,
        kdDesa: cleanCode,
      },
    });

    return {
      statusCode: 200,
      message: `Otorisasi kode desa '${villageCode}' berhasil dicabut (${deleteResult.count} entri dihapus).`,
    };
  }

  /**
   * Memperbarui cakupan izin / scope API aplikasi eksternal
   */
  async updateScopes(
    id: string,
    dto: UpdateApplicationScopesDto,
    actor: AuthenticatedDashboardUser,
  ) {
    const scope = resolveBestScope(actor, [
      ['applications', 'scopes'],
      ['applications', 'update'],
    ]);
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    assertRecordScope(scope, actor, app, {
      actionLabel: 'mengubah scope API',
    });

    const requestedScopes = Array.from(new Set(dto.scopes || []));

    for (const code of requestedScopes) {
      await this.prisma.permission.upsert({
        where: { code },
        create: {
          code,
          groupName: code.startsWith('siskeudes:')
            ? 'SISKEUDES_API'
            : 'GENERAL_API',
          description: `Hak akses endpoint ${code}`,
        },
        update: {},
      });
    }

    await this.prisma.clientAppScope.deleteMany({
      where: { clientAppId: id },
    });

    if (requestedScopes.length > 0) {
      const permissions = await this.prisma.permission.findMany({
        where: { code: { in: requestedScopes } },
      });

      if (permissions.length > 0) {
        await this.prisma.clientAppScope.createMany({
          data: permissions.map((p) => ({
            clientAppId: id,
            permissionId: p.id,
          })),
        });
      }
    }

    const updatedScopes = await this.prisma.clientAppScope.findMany({
      where: { clientAppId: id },
      include: { permission: true },
    });

    this.logger.log(
      `Scopes aplikasi '${app.appName}' diperbarui: [${requestedScopes.join(', ')}]`,
    );

    return {
      statusCode: 200,
      message: 'Hak akses API & Scope aplikasi berhasil diperbarui',
      data: {
        id: app.id,
        appName: app.appName,
        scopes: updatedScopes.map((s) => ({
          id: s.id,
          permissionId: s.permissionId,
          code: s.permission.code,
          description: s.permission.description,
        })),
      },
    };
  }
}
