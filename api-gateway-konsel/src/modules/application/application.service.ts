import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { normalizeVillageCode } from '../../common/utils/village.util.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AddIpWhitelistDto } from './dto/add-ip.dto.js';
import { AddVillageAccessDto } from './dto/add-village.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mendaftarkan aplikasi eksternal baru (Default Status: PENDING)
   */
  async registerApplication(dto: CreateApplicationDto) {
    // Generate Client ID unik (contoh: ksl_app_a1b2c3d4)
    const rawId = crypto.randomBytes(4).toString('hex');
    const clientId = `ksl_app_${rawId}`;

    // Generate Client Secret acak berkekuatan tinggi (32 bytes base64url)
    const rawSecret = `sec_${crypto.randomBytes(24).toString('base64url')}`;
    const secretPrefix = rawSecret.slice(0, 7); // 'sec_abc...'

    // Hash secret dengan Bcrypt
    const clientSecretHash = await bcrypt.hash(rawSecret, 10);

    // Normalisasi kode desa yang diajukan (menghilangkan trailing dot)
    const normalizedVillages = Array.from(
      new Set((dto.villageCodes || []).map(normalizeVillageCode).filter(Boolean)),
    );

    // Cari permissions id untuk scopes yang diajukan
    const requestedScopes = dto.scopes || [];
    const permissions = await this.prisma.permission.findMany({
      where: { code: { in: requestedScopes } },
    });

    const app = await this.prisma.clientApp.create({
      data: {
        appName: dto.appName,
        organization: dto.organization || null,
        clientId,
        clientSecretHash,
        secretPrefix,
        status: 'PENDING', // Wajib melalui persetujuan admin dashboard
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
        organization: app.organization,
        status: app.status,
        clientId: app.clientId,
        clientSecret: rawSecret, // DITAMPILKAN HANYA SATU KALI INI SAJA!
        secretNotice:
          'PENTING: Simpan client_secret ini sekarang. Nilai secret tidak akan ditampilkan lagi demi keamanan.',
        rateLimitPerMinute: app.rateLimitPerMinute,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        scopes: app.scopes.map((s) => s.permission.code),
        whitelistedIps: app.ipWhitelists.map((ip) => ip.ipAddress),
        createdAt: app.createdAt,
      },
    };
  }

  /**
   * Menampilkan daftar seluruh aplikasi terdaftar (untuk Admin Dashboard)
   */
  async listApplications() {
    const apps = await this.prisma.clientApp.findMany({
      include: {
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
      data: apps.map((app) => ({
        id: app.id,
        appName: app.appName,
        organization: app.organization,
        clientId: app.clientId,
        secretPrefix: `${app.secretPrefix}****`,
        status: app.status,
        rateLimitPerMinute: app.rateLimitPerMinute,
        totalVillages: app.villageAccess.length,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        scopes: app.scopes.map((s) => s.permission.code),
        whitelistedIps: app.ipWhitelists.map((ip) => ip.ipAddress),
        createdAt: app.createdAt,
      })),
    };
  }

  /**
   * Mendapatkan detail satu aplikasi
   */
  async getApplicationById(id: string) {
    const app = await this.prisma.clientApp.findUnique({
      where: { id },
      include: {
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

    return {
      statusCode: 200,
      data: {
        id: app.id,
        appName: app.appName,
        organization: app.organization,
        clientId: app.clientId,
        secretPrefix: `${app.secretPrefix}****`,
        status: app.status,
        rateLimitPerMinute: app.rateLimitPerMinute,
        allowedVillages: app.villageAccess.map((v) => v.kdDesa),
        scopes: app.scopes.map((s) => s.permission.code),
        ipWhitelists: app.ipWhitelists,
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
      },
    };
  }

  /**
   * Mengubah status persetujuan aplikasi (APPROVED, REJECTED, SUSPENDED)
   */
  async updateStatus(id: string, dto: UpdateApplicationStatusDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    const updated = await this.prisma.clientApp.update({
      where: { id },
      data: { status: dto.status },
    });

    this.logger.log(
      `Status aplikasi '${app.appName}' diubah menjadi '${dto.status}'`,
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
  async addIpWhitelist(id: string, dto: AddIpWhitelistDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
   * Menambahkan otorisasi kode desa ke aplikasi (normalisasi otomatis)
   */
  async addVillageAccess(id: string, dto: AddVillageAccessDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    const normalizedList = Array.from(
      new Set(dto.villageCodes.map(normalizeVillageCode).filter(Boolean)),
    );

    if (normalizedList.length === 0) {
      throw new BadRequestException('Kode desa yang diberikan tidak valid');
    }

    // Insert ignore duplicate
    for (const kdDesa of normalizedList) {
      await this.prisma.clientAppVillageAccess.upsert({
        where: {
          clientAppId_kdDesa: {
            clientAppId: id,
            kdDesa,
          },
        },
        create: {
          clientAppId: id,
          kdDesa,
        },
        update: {},
      });
    }

    const allVillages = await this.prisma.clientAppVillageAccess.findMany({
      where: { clientAppId: id },
    });

    return {
      statusCode: 200,
      message: `${normalizedList.length} kode desa berhasil ditambahkan ke otorisasi aplikasi`,
      totalAuthorizedVillages: allVillages.length,
      allowedVillages: allVillages.map((v) => v.kdDesa),
    };
  }
}

