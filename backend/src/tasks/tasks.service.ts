import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { Role, TaskPriority, TaskStatus } from '../common/enums';
import { UsersService } from '../users/users.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto, TaskSortBy } from './dto/list-tasks-query.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './task.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly repo: Repository<Task>,
    private readonly users: UsersService,
  ) {}

  // ---------- permission rules (see "Хэрэглэгчийн эрх" table) ----------

  private isAdmin(user: AuthUser) {
    return user.role === Role.ADMIN;
  }
  private isCreator(task: Task, user: AuthUser) {
    return task.createdBy === user.id;
  }
  private isAssignee(task: Task, user: AuthUser) {
    return task.assignedTo === user.id;
  }
  /** view + change status: ADMIN, creator, assignee */
  private canView(task: Task, user: AuthUser) {
    return this.isAdmin(user) || this.isCreator(task, user) || this.isAssignee(task, user);
  }
  /** edit + delete: ADMIN or creator */
  private canEdit(task: Task, user: AuthUser) {
    return this.isAdmin(user) || this.isCreator(task, user);
  }

  /** A USER only ever sees tasks they created or that are assigned to them. */
  private applyScope(qb: SelectQueryBuilder<Task>, user: AuthUser) {
    if (this.isAdmin(user)) return;
    qb.andWhere(
      new Brackets((b) =>
        b.where('task.createdBy = :me', { me: user.id }).orWhere('task.assignedTo = :me', { me: user.id }),
      ),
    );
  }

  private present(task: Task, user: AuthUser) {
    const isOverdue =
      task.status !== TaskStatus.DONE && !!task.dueDate && new Date(task.dueDate).getTime() < Date.now();
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      isOverdue,
      assignedTo: task.assignedTo,
      assignee: task.assignee ? { id: task.assignee.id, name: task.assignee.name } : null,
      createdBy: task.createdBy,
      creator: task.creator ? { id: task.creator.id, name: task.creator.name } : null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      permissions: {
        canEdit: this.canEdit(task, user),
        canDelete: this.canEdit(task, user),
        canChangeStatus: this.canView(task, user),
      },
    };
  }

  private async load(id: number) {
    const task = await this.repo.findOne({ where: { id }, relations: { assignee: true, creator: true } });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private async assertAssigneeExists(id: number | null | undefined) {
    if (id === null || id === undefined) return;
    if (!(await this.users.findById(id))) {
      throw new BadRequestException('Assignee does not exist');
    }
  }

  // ---------- use cases ----------

  async create(dto: CreateTaskDto, user: AuthUser) {
    await this.assertAssigneeExists(dto.assignedTo);
    const saved = await this.repo.save(
      this.repo.create({
        title: dto.title,
        description: dto.description ?? null,
        status: TaskStatus.TODO, // always starts as TODO
        priority: dto.priority ?? TaskPriority.MEDIUM,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        assignedTo: dto.assignedTo ?? null,
        createdBy: user.id, // taken from the JWT, never from the body
      }),
    );
    return this.present(await this.load(saved.id), user);
  }

  async findAll(q: ListTasksQueryDto, user: AuthUser) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const order = q.order ?? 'DESC';

    const qb = this.repo
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignee', 'assignee')
      .leftJoinAndSelect('task.creator', 'creator');

    this.applyScope(qb, user);

    if (q.search) {
      const escaped = q.search.replace(/[\\%_]/g, (c) => `\\${c}`);
      qb.andWhere('task.title LIKE :search', { search: `%${escaped}%` });
    }
    if (q.status) qb.andWhere('task.status = :status', { status: q.status });
    if (q.priority) qb.andWhere('task.priority = :priority', { priority: q.priority });
    if (q.assignedTo) qb.andWhere('task.assignedTo = :assignee', { assignee: q.assignedTo });
    if (q.overdue) {
      qb.andWhere('task.status <> :done AND task.dueDate IS NOT NULL AND task.dueDate < :now', {
        done: TaskStatus.DONE,
        now: new Date(),
      });
    }

    switch (q.sortBy) {
      case TaskSortBy.PRIORITY:
        // enum text would sort HIGH < LOW < MEDIUM, so sort by the real rank
        qb.orderBy("FIELD(task.priority, 'LOW', 'MEDIUM', 'HIGH')", order);
        break;
      case TaskSortBy.STATUS:
        qb.orderBy("FIELD(task.status, 'TODO', 'IN_PROGRESS', 'DONE')", order);
        break;
      case TaskSortBy.DUE_DATE:
        // tasks without a due date always go last
        qb.orderBy('task.dueDate IS NULL', 'ASC').addOrderBy('task.dueDate', order);
        break;
      case TaskSortBy.TITLE:
        qb.orderBy('task.title', order);
        break;
      default:
        qb.orderBy('task.createdAt', order);
    }
    qb.addOrderBy('task.id', 'DESC');

    qb.offset((page - 1) * limit).limit(limit);
    const [rows, total] = await qb.getManyAndCount();

    return {
      items: rows.map((t) => this.present(t, user)),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(id: number, user: AuthUser) {
    const task = await this.load(id);
    if (!this.canView(task, user)) {
      throw new ForbiddenException('You do not have access to this task');
    }
    return this.present(task, user);
  }

  async update(id: number, dto: UpdateTaskDto, user: AuthUser) {
    const task = await this.load(id);
    if (!this.canEdit(task, user)) {
      throw new ForbiddenException(
        this.isAssignee(task, user)
          ? 'An assignee can only change the status of a task'
          : 'Only the creator or an ADMIN can edit this task',
      );
    }

    if (dto.assignedTo !== undefined) {
      await this.assertAssigneeExists(dto.assignedTo);
      task.assignedTo = dto.assignedTo;
      task.assignee = null; // relation is re-loaded below
    }
    if (dto.title !== undefined) task.title = dto.title;
    if (dto.description !== undefined) task.description = dto.description;
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.dueDate !== undefined) task.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;

    await this.repo.save(task);
    return this.present(await this.load(id), user);
  }

  async updateStatus(id: number, status: TaskStatus, user: AuthUser) {
    const task = await this.load(id);
    if (!this.canView(task, user)) {
      throw new ForbiddenException('You cannot change the status of this task');
    }
    task.status = status;
    await this.repo.save(task);
    return this.present(await this.load(id), user);
  }

  async remove(id: number, user: AuthUser) {
    const task = await this.load(id);
    if (!this.canEdit(task, user)) {
      throw new ForbiddenException('Only the creator or an ADMIN can delete this task');
    }
    await this.repo.delete(id);
    return { id, deleted: true };
  }

  /** Dashboard numbers, counted by MySQL. USER: own tasks, ADMIN: all tasks. */
  async stats(user: AuthUser) {
    const qb = this.repo
      .createQueryBuilder('task')
      .select('COUNT(*)', 'total')
      .addSelect("COALESCE(SUM(task.status = 'TODO'), 0)", 'todo')
      .addSelect("COALESCE(SUM(task.status = 'IN_PROGRESS'), 0)", 'inProgress')
      .addSelect("COALESCE(SUM(task.status = 'DONE'), 0)", 'done')
      .addSelect(
        "COALESCE(SUM(task.status <> 'DONE' AND task.dueDate IS NOT NULL AND task.dueDate < :now), 0)",
        'overdue',
      )
      .setParameter('now', new Date());
    this.applyScope(qb, user);

    const raw = await qb.getRawOne();
    return {
      total: Number(raw.total),
      todo: Number(raw.todo),
      inProgress: Number(raw.inProgress),
      done: Number(raw.done),
      overdue: Number(raw.overdue),
    };
  }
}
