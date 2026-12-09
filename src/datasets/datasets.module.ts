import { Module } from '@nestjs/common';
import { DatasetsService } from './datasets.service.js';
import { DatasetsController } from './datasets.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [DatasetsController],
  providers: [DatasetsService],
})
export class DatasetsModule {}
