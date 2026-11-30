import { IsEnum } from 'class-validator';
import { Role } from '../../common/enums';

export class UpdateRoleDto {
  @IsEnum(Role)
  role: Role;
}
