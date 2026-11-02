import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PERMISSIONS_KEY,
  SCOPES_KEY,
} from '../decorators/require-permissions.decorator.js';

@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes =
      this.reflector.getAllAndOverride<string[]>(SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ||
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);

    if (!requiredScopes || requiredScopes.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('Identitas kredensial tidak ditemukan');
    }

    // Mendapatkan scopes atau permissions yang dimiliki (bisa dari user dashboard atau client app)
    const activePermissions: string[] =
      user.type === 'DASHBOARD_USER'
        ? user.permissions || []
        : user.scopes || [];

    // Super Admin dashboard memiliki bypass akses
    if (user.roles?.includes('SUPER_ADMIN')) {
      return true;
    }

    const hasScope = requiredScopes.some((scope) =>
      activePermissions.includes(scope),
    );

    if (!hasScope) {
      throw new ForbiddenException(
        `Akses ditolak. Token Anda memerlukan salah satu izin/scope: [${requiredScopes.join(', ')}]`,
      );
    }

    return true;
  }
}

