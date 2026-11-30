import * as bcrypt from 'bcrypt';
import dataSource from './data-source';
import { Role, TaskPriority, TaskStatus } from '../common/enums';
import { Task } from '../tasks/task.entity';
import { User } from '../users/user.entity';

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

/**
 * Inserts 1 ADMIN, 2 USER and 10 tasks into MySQL.
 * Safe to run twice: nothing is inserted when users already exist.
 */
async function seed() {
  await dataSource.initialize();
  const users = dataSource.getRepository(User);
  const tasks = dataSource.getRepository(Task);

  if ((await users.count()) > 0) {
    console.log('Database already has users - seed skipped.');
    await dataSource.destroy();
    return;
  }

  const hash = (p: string) => bcrypt.hash(p, 10);
  const [admin, user1, user2] = await users.save([
    users.create({ name: 'Admin', email: 'admin@example.com', passwordHash: await hash('AdminPass123!'), role: Role.ADMIN }),
    users.create({ name: 'User 1', email: 'user@example.com', passwordHash: await hash('UserPass123!'), role: Role.USER }),
    users.create({ name: 'User 2', email: 'user2@example.com', passwordHash: await hash('UserPass123!'), role: Role.USER }),
  ]);

  const t = (
    title: string,
    status: TaskStatus,
    priority: TaskPriority,
    assignedTo: User | null,
    createdBy: User,
    dueDate: Date | null,
    description: string | null = null,
  ) =>
    tasks.create({ title, status, priority, assignedTo: assignedTo?.id ?? null, createdBy: createdBy.id, dueDate, description });

  await tasks.save([
    // the three examples from the specification
    t('Login page хөгжүүлэх', TaskStatus.TODO, TaskPriority.HIGH, user1, admin, inDays(5), 'Login болон Register форм, validation.'),
    t('REST API холбох', TaskStatus.IN_PROGRESS, TaskPriority.MEDIUM, user2, admin, inDays(8), 'Frontend-ийг NestJS API-тай холбох.'),
    t('Database schema', TaskStatus.DONE, TaskPriority.LOW, user1, admin, inDays(-6), 'users, tasks хүснэгт, migration.'),
    // more data: different statuses, priorities and one overdue task per case
    t('Design System Audit', TaskStatus.DONE, TaskPriority.HIGH, user1, user1, inDays(-10)),
    t('Landing Page Copywriting', TaskStatus.IN_PROGRESS, TaskPriority.HIGH, user2, admin, inDays(2)),
    t('Key Metrics Layout', TaskStatus.TODO, TaskPriority.LOW, user1, user1, inDays(-3), 'Хугацаа хэтэрсэн жишээ.'),
    t('QA Testing', TaskStatus.IN_PROGRESS, TaskPriority.LOW, user2, user2, inDays(10)),
    t('Prototype Review', TaskStatus.TODO, TaskPriority.MEDIUM, user2, admin, inDays(14)),
    t('UX Audit', TaskStatus.TODO, TaskPriority.MEDIUM, null, admin, null, 'Хариуцагчгүй, хугацаагүй.'),
    t('Review Landing Page', TaskStatus.DONE, TaskPriority.MEDIUM, user2, user2, inDays(-1)),
  ]);

  console.log('Seed done: 3 users, 10 tasks');
  console.log('  ADMIN  admin@example.com  / AdminPass123!');
  console.log('  USER   user@example.com   / UserPass123!');
  console.log('  USER   user2@example.com  / UserPass123!');
  await dataSource.destroy();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
