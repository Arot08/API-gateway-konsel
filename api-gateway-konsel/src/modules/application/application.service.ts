import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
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
import { UpdateApplicationStatusDto } from './dto/update-status.dto.js';
import { UpdateApplicationScopesDto } from './dto/update-scopes.dto.js';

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

    // Larang permintaan akses wildcard (*) pada pendaftaran publik; hanya admin yang boleh menetapkan '*'
    if (normalizedVillages.includes('*')) {
      throw new BadRequestException(
        'Akses wildcard (*) tidak dapat diajukan lewat registrasi publik. Hubungi Admin Dashboard.',
      );
    }

    // Cari permissions id untuk scopes yang diajukan
    const requestedScopes = dto.scopes || [];
    const permissions = await this.prisma.permission.findMany({
      where: { code: { in: requestedScopes } },
    });

    // Enkripsi Client Secret menggunakan AES-256-GCM agar aman di database namun dapat dibuka oleh SUPER_ADMIN
    const encryptedSecret = encryptClientSecret(
      rawSecret,
      this.getEncryptionKey(),
    );

    const app = await this.prisma.clientApp.create({
      data: {
        appName: dto.appName,
        organization: dto.organization || null,
        clientId,
        clientSecretHash,
        secretPrefix,
        clientSecret: encryptedSecret, // Disimpan dalam format terenkripsi AES-256-GCM (enc:v1:...)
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
   * Membuka/mendekripsi Client Secret utuh khusus untuk SUPER_ADMIN (on-demand).
   * Jika masih ada data legacy plaintext yang valid di DB, otomatis ditingkatkan ke AES-256-GCM.
   */
  async revealClientSecret(id: string, requestedBy?: string) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
      // Migrasi otomatis data lama (legacy plaintext) ke format terenkripsi AES-256-GCM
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
      `[AUDIT] Client Secret aplikasi '${app.appName}' (${app.clientId}) diakses oleh ${requestedBy || 'SUPER_ADMIN'}`,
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
   * Merotasi Client Secret aplikasi secara aman (disimpan terenkripsi AES-256-GCM)
   */
  async rotateClientSecret(id: string) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
      `Client Secret untuk aplikasi '${app.appName}' (${app.clientId}) telah dirotasi`,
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
          'Secret lama sudah tidak berlaku. Secret baru tersimpan terenkripsi dan dapat dilihat oleh Super Admin.',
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
   * Mengedit/memperbarui IP Whitelist aplikasi
   */
  async updateIpWhitelist(id: string, ipId: number, dto: UpdateIpWhitelistDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
          dto.description !== undefined ? dto.description.trim() : existingIp.description,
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
  async deleteIpWhitelist(id: string, ipId: number) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
  async updateVillageAccess(id: string, dto: UpdateVillageAccessDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    const rawList = dto.villageCodes || [];
    const normalizedList = Array.from(
      new Set(rawList.map(normalizeVillageCode).filter(Boolean)),
    );

    // Jalankan dalam transaksi Prisma MySQL
    await this.prisma.$transaction(async (tx) => {
      // Hapus seluruh otorisasi desa lama
      await tx.clientAppVillageAccess.deleteMany({
        where: { clientAppId: id },
      });

      // Tambahkan daftar baru jika ada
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
  async removeVillageAccess(id: string, villageCode: string) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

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
  async updateScopes(id: string, dto: UpdateApplicationScopesDto) {
    const app = await this.prisma.clientApp.findUnique({ where: { id } });
    if (!app) {
      throw new NotFoundException(`Aplikasi dengan ID '${id}' tidak ditemukan`);
    }

    const requestedScopes = Array.from(new Set(dto.scopes || []));

    // Pastikan seluruh permission code terdaftar di tabel permissions
    for (const code of requestedScopes) {
      await this.prisma.permission.upsert({
        where: { code },
        create: {
          code,
          groupName: code.startsWith('siskeudes:') ? 'SISKEUDES_API' : 'GENERAL_API',
          description: `Hak akses endpoint ${code}`,
        },
        update: {},
      });
    }

    // Hapus relasi scopes lama
    await this.prisma.clientAppScope.deleteMany({
      where: { clientAppId: id },
    });

    // Tambah relasi scopes baru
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

    // Ambil detail scopes terbaru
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

