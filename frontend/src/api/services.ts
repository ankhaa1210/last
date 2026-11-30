import { api } from './client';
import type {
  Assignee,
  Paged,
  Role,
  Stats,
  Task,
  TaskInput,
  TaskStatus,
  User,
} from './types';

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ accessToken: string; user: User }>('/auth/login', { email, password }).then((r) => r.data),
  register: (data: { name: string; email: string; password: string; confirmPassword: string }) =>
    api.post<User>('/auth/register', data).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
};

export const tasksApi = {
  list: (params: Record<string, string | number | boolean | undefined>) =>
    api.get<Paged<Task>>('/tasks', { params }).then((r) => r.data),
  stats: () => api.get<Stats>('/tasks/stats').then((r) => r.data),
  get: (id: number | string) => api.get<Task>(`/tasks/${id}`).then((r) => r.data),
  create: (data: TaskInput) => api.post<Task>('/tasks', data).then((r) => r.data),
  update: (id: number | string, data: Partial<TaskInput>) =>
    api.patch<Task>(`/tasks/${id}`, data).then((r) => r.data),
  setStatus: (id: number | string, status: TaskStatus) =>
    api.patch<Task>(`/tasks/${id}/status`, { status }).then((r) => r.data),
  remove: (id: number | string) => api.delete(`/tasks/${id}`).then((r) => r.data),
};

export const usersApi = {
  list: () => api.get<User[]>('/users').then((r) => r.data),
  assignees: () => api.get<Assignee[]>('/users/assignees').then((r) => r.data),
  setRole: (id: number, role: Role) => api.patch<User>(`/users/${id}/role`, { role }).then((r) => r.data),
};
