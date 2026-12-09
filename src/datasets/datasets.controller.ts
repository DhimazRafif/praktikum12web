import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { DatasetsService } from './datasets.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { IsOptional, IsString, MinLength } from 'class-validator';

class CreateDatasetDto {
  @IsString()
  @MinLength(2)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;
}

class UpdateDatasetDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

@Controller('datasets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DatasetsController {
  constructor(private readonly datasetsService: DatasetsService) {}
  @Get('admin/all')
  @Roles('admin')
  findAllForAdmin() {
    return this.datasetsService.findAllAdmin();
  }

  @Post()
  create(@Req() req: any, @Body() dto: CreateDatasetDto) {
    return this.datasetsService.create(req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: any) {
    return this.datasetsService.findAllByOwner(req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.datasetsService.findOneWithOwnershipCheck(
      id,
      req.user.id,
      req.user.role,
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: UpdateDatasetDto,
  ) {
    return this.datasetsService.update(id, req.user.id, req.user.role, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.datasetsService.remove(id, req.user.id, req.user.role);
  }
}
