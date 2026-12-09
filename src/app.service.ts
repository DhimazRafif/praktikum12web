import { Injectable } from '@nestjs/common';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';

@Injectable()
export class AppService {
  getHello() {
    return { judul: 'Bapak Aing KDM ' };
  }
}
