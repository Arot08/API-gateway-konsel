import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Guard JWT opsional: memvalidasi token Bearer jika dikirim di header Authorization,
 * namun tetap mengizinkan request publik bila tidak ada header Authorization.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const authHeader = req?.headers?.authorization;
    if (!authHeader) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest(_err: any, user: any) {
    return user || null;
  }
}
