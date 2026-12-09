import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DatasetsService {
  constructor(private readonly prisma: PrismaService) {}

  create(ownerId: string, dto: { title: string; description?: string }) {
    return this.prisma.dataset.create({
      data: {
        title: dto.title,
        description: dto.description,
        ownerId,
      },
    });
  }

  findAllByOwner(ownerId: string) {
    return this.prisma.dataset.findMany({ where: { ownerId } });
  }

  findAllAdmin() {
    return this.prisma.dataset.findMany({
      include: { owner: { select: { id: true, email: true, role: true } } },
    });
  }

  async findOneWithOwnershipCheck(id: string, userId: string, role: string) {
    const dataset = await this.prisma.dataset.findUnique({ where: { id } });
    if (!dataset) {
      throw new NotFoundException('Dataset tidak ditemukan');
    }
    if (dataset.ownerId !== userId && role !== 'admin') {
      throw new ForbiddenException('Anda tidak berhak mengakses dataset ini');
    }
    return dataset;
  }

  async update(
    id: string,
    userId: string,
    role: string,
    dto: { title?: string; description?: string },
  ) {
    await this.findOneWithOwnershipCheck(id, userId, role);
    return this.prisma.dataset.update({ where: { id }, data: dto });
  }

  async remove(id: string, userId: string, role: string) {
    await this.findOneWithOwnershipCheck(id, userId, role);
    return this.prisma.dataset.delete({ where: { id } });
  }
}
