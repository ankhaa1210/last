import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { UpdateStatusDto, UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired JWT' })
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'List tasks with search, filters, sorting and pagination',
    description: 'USER sees own (created or assigned) tasks. ADMIN sees all tasks.',
  })
  @ApiOkResponse({ description: '{ items, total, page, limit, totalPages }' })
  @ApiBadRequestResponse({ description: 'Invalid query parameter' })
  findAll(@Query() query: ListTasksQueryDto, @CurrentUser() user: AuthUser) {
    return this.tasks.findAll(query, user);
  }

  // Must be declared before ':id'.
  @Get('stats')
  @ApiOperation({ summary: 'Dashboard statistics (USER: own tasks, ADMIN: all)' })
  @ApiOkResponse({ description: '{ total, todo, inProgress, done, overdue }' })
  stats(@CurrentUser() user: AuthUser) {
    return this.tasks.stats(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Task details' })
  @ApiOkResponse({ description: 'The task' })
  @ApiForbiddenResponse({ description: 'Not your task' })
  @ApiNotFoundResponse({ description: 'Task not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.tasks.findOne(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task (status starts as TODO, createdBy comes from the JWT)' })
  @ApiCreatedResponse({ description: 'The created task' })
  @ApiBadRequestResponse({ description: 'Validation failed / assignee does not exist' })
  create(@Body() dto: CreateTaskDto, @CurrentUser() user: AuthUser) {
    return this.tasks.create(dto, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a task (creator or ADMIN)' })
  @ApiOkResponse({ description: 'The updated task' })
  @ApiBadRequestResponse({ description: 'Validation failed / assignee does not exist' })
  @ApiForbiddenResponse({ description: 'Not the creator and not an ADMIN' })
  @ApiNotFoundResponse({ description: 'Task not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tasks.update(id, dto, user);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change only the status (ADMIN, creator or assignee)' })
  @ApiOkResponse({ description: 'The updated task' })
  @ApiForbiddenResponse({ description: 'Not your task' })
  @ApiNotFoundResponse({ description: 'Task not found' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tasks.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a task (creator or ADMIN)' })
  @ApiOkResponse({ description: '{ id, deleted: true }' })
  @ApiForbiddenResponse({ description: 'Not the creator and not an ADMIN' })
  @ApiNotFoundResponse({ description: 'Task not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.tasks.remove(id, user);
  }
}
