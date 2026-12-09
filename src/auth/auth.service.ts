// src/auth/auth.service.ts
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { RegisterDto } from './dto/register-auth.dto.js';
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

  async register(dto: RegisterDto) {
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
    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    return this.issueToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });
  }

  private async issueToken(user: { id: string; email: string; role: Role }) {
    const refreshToken = this.generateRawToken();
    await this.prisma.refreshToken.create({
      data: {
        tokenHash: this.hashToken(refreshToken),
        userId: user.id,
        expiredAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });
    return {
      accessToken: this.signAccessToken(user.id, user.email, user.role),
      refreshToken,
      user,
    };
  }

  private signAccessToken(sub: string, email: string, role: Role) {
    return this.jwtService.sign({ sub, email, role });
  }

  private generateRawToken() {
    return randomBytes(32).toString('hex');
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  async refresh(rawToken?: string) {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh token missing');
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
      accessToken: this.signAccessToken(
        stored.user.id,
        stored.user.email,
        stored.user.role,
      ),
      refreshToken: newRawToken,
      user: stored.user,
    };
  }

  async logout(rawToken?: string) {
    if (rawToken) {
      const tokenHash = this.hashToken(rawToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { message: 'Logout berhasil' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, createdAt: true },
    });
    if (!user) {
      throw new UnauthorizedException('User tidak ditemukan');
    }
    return user;
  }
}
