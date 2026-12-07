import { IsIn, IsOptional, IsString } from 'class-validator';
import type { Priority } from '../entities/task.entity.js';

export class CreateTaskDto {
  @IsString()
  title: string;

  @IsOptional()
  description?: string;

  @IsOptional()
  dueDate?: string;

  @IsOptional()
  @IsIn(['low', 'medium', 'high'])
  priority: Priority;
}
