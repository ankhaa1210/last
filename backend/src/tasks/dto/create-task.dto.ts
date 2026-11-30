import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TaskPriority } from '../../common/enums';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTaskDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  /** ISO 8601 date, e.g. 2026-12-31 or 2026-12-31T09:00:00Z. null clears it. */
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  /** Id of a registered user. null clears it. */
  @IsOptional()
  @IsInt()
  assignedTo?: number | null;
}
