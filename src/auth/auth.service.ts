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
    });
    return this.buildToken(user.id, user.email);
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
    return this.buildToken(user.id, user.email);
  }

  private buildToken(sub: string, email: string) {
    const accessToken = this.jwtService.sign({ sub, email });
    return { accessToken, user: { id: sub, email } };
  }
}
