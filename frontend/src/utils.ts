import type { TaskPriority, TaskStatus } from './api/types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

export const STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];
export const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH'];

/**
 * Due dates are "date only" values. They are stored as the end of that day in UTC
 * and always displayed in UTC, so the same calendar date shows in every time zone.
 */
export function formatDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** value of <input type="date"> -> value sent to the API */
export const dateInputToApi = (v: string): string | null => (v ? `${v}T23:59:59.000Z` : null);
/** API value -> value of <input type="date"> */
export const apiToDateInput = (iso: string | null): string => (iso ? iso.slice(0, 10) : '');

export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();
