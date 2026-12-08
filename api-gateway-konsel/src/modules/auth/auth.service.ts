import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import net from 'node:net';
import { PrismaService } from '../../database/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { OAuthTokenDto } from './dto/oauth-token.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Helper hash string menggunakan SHA-256 (untuk Refresh Token)
   */
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Memeriksa apakah alamat IP klien cocok dengan daftar whitelist (IPv4, IPv6, atau CIDR).
   * Bersifat fail-closed: jika IP klien tidak valid atau kosong, hasilnya false.
   */
  private isIpWhitelisted(
    clientIp: string | undefined,
    whitelistedIps: string[],
  ): boolean {
    if (!clientIp) {
      return false;
    }

    const cleanClientIp = clientIp.trim().replace(/^::ffff:/i, '');
    const clientIpVersion = net.isIP(cleanClientIp);
    if (clientIpVersion === 0) {
      return false;
    }

    const blockList = new net.BlockList();
    for (const rawEntry of whitelistedIps) {
      const entry = rawEntry.trim();
      if (!entry) continue;

      if (entry.includes('/')) {
        const [rawSubnet, prefixStr] = entry.split('/');
        const subnet = rawSubnet.trim().replace(/^::ffff:/i, '');
        const prefix = Number(prefixStr);
        const subnetVersion = net.isIP(subnet);

        if (subnetVersion === 4 && Number.isInteger(prefix) && prefix >= 0 && prefix <= 32) {
          blockList.addSubnet(subnet, prefix, 'ipv4');
        } else if (subnetVersion === 6 && Number.isInteger(prefix) && prefix >= 0 && prefix <= 128) {
          blockList.addSubnet(subnet, prefix, 'ipv6');
        }
      } else {
        const cleanAddr = entry.replace(/^::ffff:/i, '');
        const addrVersion = net.isIP(cleanAddr);
        if (addrVersion === 4) {
          blockList.addAddress(cleanAddr, 'ipv4');
        } else if (addrVersion === 6) {
          blockList.addAddress(cleanAddr, 'ipv6');
        }
      }
    }

    return blockList.check(
      cleanClientIp,
      clientIpVersion === 4 ? 'ipv4' : 'ipv6',
    );
  }

  /**
   * 1. Login Pengguna Dashboard (Email / Username + Password)
   */
  async login(loginDto: LoginDto) {
    const { identifier, password } = loginDto;

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
      include: {
        organization: true,
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Email/username atau kata sandi salah');
    }

    if (!user.isActive) {
      throw new ForbiddenException(
        'Akun Anda dinonaktifkan. Hubungi Administrator.',
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email/username atau kata sandi salah');
    }

    // Ambil daftar roles dan permissions
    const roles = user.roles.map((ur) => ur.role.name);
    const permissions = Array.from(
      new Set(
        user.roles.flatMap((ur) =>
          ur.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    // Buat JWT Access Token (15 menit)
    const accessPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
      type: 'DASHBOARD_USER',
      roles,
      permissions,
    };

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      expiresIn: (this.configService.get<string>('JWT_EXPIRES_IN') || '15m') as any,
    });

    // Buat Refresh Token Opaque (64 char hex)
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);

    const refreshExpiresDays = 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + refreshExpiresDays);

    // Simpan hash Refresh Token ke database MySQL
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    // Perbarui waktu login terakhir
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      statusCode: 200,
      message: 'Login dashboard berhasil',
      data: {
        accessToken,
        refreshToken: rawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: 900, // 15 menit dalam detik
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          fullName: user.fullName,
          organizationId: user.organizationId ?? null,
          organizationName: user.organization?.name ?? null,
          organizationCode: user.organization?.code ?? null,
          roles,
          permissions,
        },
      },
    };
  }

  /**
   * 2. Rotasi Refresh Token (Perpanjangan sesi dashboard)
   */
  async refresh(refreshTokenDto: RefreshTokenDto) {
    const { refreshToken } = refreshTokenDto;
    const incomingHash = this.hashToken(refreshToken);

    const savedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: incomingHash },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!savedToken) {
      throw new UnauthorizedException('Refresh token tidak valid');
    }

    // Deteksi Token Reuse (Pencurian Token): Jika token yang sudah dicabut dicoba pakai lagi
    if (savedToken.isRevoked) {
      this.logger.warn(
        `Terdeteksi percobaan token reuse pada user ${savedToken.userId}. Mencabut seluruh sesi aktif!`,
      );
      // Cabut seluruh sesi aktif milik user ini untuk keamanan
      await this.prisma.refreshToken.updateMany({
        where: { userId: savedToken.userId, isRevoked: false },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException(
        'Sesi terindikasi tidak aman. Silakan login kembali.',
      );
    }

    if (new Date() > savedToken.expiresAt) {
      throw new UnauthorizedException(
        'Refresh token telah kedaluwarsa. Silakan login ulang.',
      );
    }

    const user = savedToken.user;
    if (!user || !user.isActive) {
      throw new UnauthorizedException(
        'Akun pengguna tidak aktif atau tidak ditemukan',
      );
    }

    // Cabut refresh token lama
    await this.prisma.refreshToken.update({
      where: { id: savedToken.id },
      data: { isRevoked: true },
    });

    // Buat refresh token baru (Rotasi)
    const newRawRefreshToken = crypto.randomBytes(32).toString('hex');
    const newExpiresAt = new Date();
    newExpiresAt.setDate(newExpiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(newRawRefreshToken),
        expiresAt: newExpiresAt,
      },
    });

    const roles = user.roles.map((ur) => ur.role.name);
    const permissions = Array.from(
      new Set(
        user.roles.flatMap((ur) =>
          ur.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    const accessPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
      type: 'DASHBOARD_USER',
      roles,
      permissions,
    };

    const newAccessToken = await this.jwtService.signAsync(accessPayload, {
      expiresIn: (this.configService.get<string>('JWT_EXPIRES_IN') || '15m') as any,
    });

    return {
      statusCode: 200,
      message: 'Token berhasil diperbarui',
      data: {
        accessToken: newAccessToken,
        refreshToken: newRawRefreshToken,
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    };
  }

  /**
   * 3. Logout dan Pencabutan Sesi Dashboard
   */
  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const incomingHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: incomingHash, userId },
        data: { isRevoked: true },
      });
    } else {
      // Cabut semua sesi user
      await this.prisma.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
    }

    return {
      statusCode: 200,
      message: 'Sesi dashboard berhasil diakhiri',
    };
  }

  /**
   * 4. OAuth 2.0 Client Credentials Grant (Aplikasi Eksternal)
   */
  async issueOAuthToken(oauthDto: OAuthTokenDto, clientIp?: string) {
    const { client_id, client_secret, scope } = oauthDto;

    const app = await this.prisma.clientApp.findUnique({
      where: { clientId: client_id },
      include: {
        ipWhitelists: true,
        scopes: {
          include: {
            permission: true,
          },
        },
        villageAccess: true,
      },
    });

    if (!app) {
      throw new UnauthorizedException('Kredensial client_id atau client_secret tidak valid');
    }

    // Verifikasi Client Secret (Bcrypt) lebih dulu untuk mencegah enumerasi status/ID
    const isSecretValid = await bcrypt.compare(
      client_secret,
      app.clientSecretHash,
    );
    if (!isSecretValid) {
      throw new UnauthorizedException('Kredensial client_id atau client_secret tidak valid');
    }

    // Verifikasi Status Persetujuan Aplikasi
    if (app.status === 'PENDING') {
      throw new ForbiddenException(
        'Pendaftaran aplikasi masih dalam status PENDING (memerlukan persetujuan Admin Dashboard).',
      );
    }

    if (app.status === 'REJECTED') {
      throw new ForbiddenException(
        'Pendaftaran aplikasi ini telah ditolak oleh Admin.',
      );
    }

    if (app.status === 'SUSPENDED' || app.status !== 'APPROVED') {
      throw new ForbiddenException('Aplikasi sedang dinonaktifkan.');
    }

    // Verifikasi masa berlaku aplikasi (jika diatur)
    if (app.expiresAt && new Date() > app.expiresAt) {
      throw new ForbiddenException('Masa berlaku izin aplikasi telah habis.');
    }

    // Verifikasi IP Whitelist (fail-closed, mendukung IPv4, IPv6, dan subnet CIDR)
    if (app.ipWhitelists && app.ipWhitelists.length > 0) {
      const cleanClientIp = (clientIp || 'unknown').trim().replace(/^::ffff:/i, '');
      const allowedList = app.ipWhitelists.map((wl) => wl.ipAddress);
      const isIpAllowed = this.isIpWhitelisted(clientIp, allowedList);

      if (!isIpAllowed) {
        this.logger.warn(
          `Penolakan IP Whitelist untuk clientId=${app.clientId}, clientIp=${cleanClientIp}`,
        );
        throw new ForbiddenException(
          `Alamat IP pengirim [${cleanClientIp}] tidak terdaftar dalam whitelist aplikasi ini.`,
        );
      }
    }

    // Ambil seluruh scopes yang diizinkan untuk aplikasi ini
    const availableScopes = app.scopes.map((s) => s.permission.code);

    // Filter scope jika klien meminta scope spesifik
    let grantedScopes = availableScopes;
    if (scope && scope.trim()) {
      const requested = scope.trim().split(/\s+/);
      const isAllRequestedAvailable = requested.every((r) =>
        availableScopes.includes(r),
      );

      if (!isAllRequestedAvailable) {
        throw new ForbiddenException(
          `Satu atau lebih scope yang diminta tidak diizinkan untuk aplikasi Anda. Scope tersedia: [${availableScopes.join(' ')}]`,
        );
      }
      grantedScopes = requested;
    }

    // Ambil daftar kode desa yang diizinkan (format normalisasi tanpa titik)
    const allowedVillages = app.villageAccess.map((v) => v.kdDesa);

    const expiresInSeconds =
      parseInt(
        this.configService.get<string>('OAUTH_TOKEN_EXPIRES_IN') || '3600',
        10,
      ) || 3600;

    // Terbitkan JWT Bearer Access Token (1 jam)
    const payload = {
      sub: app.id,
      clientId: app.clientId,
      appName: app.appName,
      type: 'EXTERNAL_APP',
      scopes: grantedScopes,
      allowedVillages,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: expiresInSeconds as any,
    });

    // Standar format respons RFC 6749 OAuth 2.0
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresInSeconds,
      scope: grantedScopes.join(' '),
      app: {
        clientId: app.clientId,
        appName: app.appName,
        organization: app.organization,
        allowedVillages,
      },
    };
  }
}

