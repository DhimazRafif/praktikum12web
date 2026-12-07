import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Auth } from '../entities/auth.entity.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
