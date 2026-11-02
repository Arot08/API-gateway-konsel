import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../database/prisma.service.js';

export interface JwtPayload {
  sub: string;
  type: 'DASHBOARD_USER' | 'EXTERNAL_APP';
  email?: string;
  username?: string;
  clientId?: string;
  appName?: string;
  roles?: string[];
  permissions?: string[];
  scopes?: string[];
  allowedVillages?: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_SECRET') ||
        configService.get<string>('auth.jwtSecret') ||
        'ksl_gateway_jwt_secret_key_2026_default_fallback',
    });
  }

  async validate(payload: JwtPayload) {
    if (!payload || !payload.sub || !payload.type) {
      throw new UnauthorizedException('Payload token tidak valid');
    }

    if (payload.type === 'DASHBOARD_USER') {
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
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
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException(
          'Akun pengguna tidak ditemukan atau dinonaktifkan',
        );
      }

      const roles = user.roles.map((ur) => ur.role.name);
      const permissions = Array.from(
        new Set(
          user.roles.flatMap((ur) =>
            ur.role.permissions.map((rp) => rp.permission.code),
          ),
        ),
      );

      return {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        type: 'DASHBOARD_USER',
        roles,
        permissions,
      };
    } else if (payload.type === 'EXTERNAL_APP') {
      const app = await this.prisma.clientApp.findUnique({
        where: { id: payload.sub },
        include: {
          scopes: {
            include: {
              permission: true,
            },
          },
          villageAccess: true,
        },
      });

      if (!app || app.status !== 'APPROVED') {
        throw new UnauthorizedException(
          'Aplikasi eksternal tidak aktif atau belum disetujui',
        );
      }

      const scopes = app.scopes.map((s) => s.permission.code);
      const allowedVillages = app.villageAccess.map((v) => v.kdDesa);

      return {
        id: app.id,
        clientId: app.clientId,
        appName: app.appName,
        type: 'EXTERNAL_APP',
        scopes,
        allowedVillages,
      };
    }

    throw new UnauthorizedException('Tipe token tidak dikenali');
  }
}

