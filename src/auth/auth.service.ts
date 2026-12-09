import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ResgisterDto } from './dto/register-auth.dto.js';
import { LoginDto } from './dto/login-auth.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { REFRESH_TOKEN_TTL_MS } from './auth.constants.js';
import { createHash, randomBytes } from 'crypto';
import type { Role } from '../generated/prisma/enums.js';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: ResgisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email telah dipakai');
    }
    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash },
      select: { id: true, email: true, role: true },
    });
    return this.IssueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const password = await bcrypt.compare(dto.password, user.passwordHash);
    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }
    return this.IssueToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });
  }

  private async IssueToken(User: { id: string; email: string; role: Role }) {
    const refreshToken = this.generateRawToken();
    await this.prisma.refreshToken.create({
      data: {
        tokenHash: this.hashToken(refreshToken),
        userId: User.id,
        expiredAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });
    return {
      accessToken: this.signAccessToken(User.id, User.email),
      refreshToken,
      User,
    };
  }

  private signAccessToken(sub: string, email: string) {
    return this.jwtService.sign({ sub, email });
  }
  private generateRawToken() {
    return randomBytes(32).toString('hex');
  }
  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  async refresh(rawToken?: string) {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh Token Missing');
    }
    const tokenHash = this.hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, email: true, role: true } },
      },
    });
    if (!stored || stored.revokedAt || stored.expiredAt <= new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const newRawToken = this.generateRawToken();
    const newExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          tokenHash: this.hashToken(newRawToken),
          userId: stored.user.id,
          expiredAt: newExpiresAt,
        },
      }),
    ]);
    return {
      accessToken: this.signAccessToken(stored.user.id, stored.user.email),
      refreshToken: newRawToken,
      user: stored.user,
    };
  }
}
