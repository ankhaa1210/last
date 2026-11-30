import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired JWT' })
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List all users (ADMIN only)' })
  @ApiOkResponse({ description: 'Array of users (no password hash)' })
  @ApiForbiddenResponse({ description: 'Caller is not an ADMIN' })
  findAll() {
    return this.users.findAll();
  }

  // Must be declared before ':id' so "assignees" is not parsed as an id.
  @Get('assignees')
  @ApiOperation({ summary: 'Users that can be picked as an assignee (id + name only)' })
  @ApiOkResponse({ description: '[{ "id": 1, "name": "Admin" }]' })
  findAssignees() {
    return this.users.findAssignees();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one user (ADMIN, or the user themself)' })
  @ApiOkResponse({ description: 'The user' })
  @ApiForbiddenResponse({ description: 'USER asked for someone else' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() me: AuthUser) {
    if (me.role !== Role.ADMIN && me.id !== id) {
      throw new ForbiddenException('You can only view your own profile');
    }
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  @Patch(':id/role')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Change a user role (ADMIN only)' })
  @ApiOkResponse({ description: 'The updated user' })
  @ApiForbiddenResponse({ description: 'Caller is not an ADMIN' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() me: AuthUser,
  ) {
    if (me.id === id && dto.role !== Role.ADMIN) {
      throw new BadRequestException('You cannot remove your own ADMIN role');
    }
    return this.users.updateRole(id, dto.role);
  }
}
