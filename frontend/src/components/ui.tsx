import { ReactNode, useEffect } from 'react';
import type { Task, TaskPriority, TaskStatus } from '../api/types';
import { PRIORITY_LABEL, STATUS_LABEL } from '../utils';

export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm font-semibold" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink border-t-transparent" />
      {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border-[1.5px] border-red-700 bg-red-50 px-4 py-4 text-sm font-medium text-red-900" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-sm mt-3" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

const STATUS_BG: Record<TaskStatus, string> = {
  TODO: 'bg-[#dfe2e8]',
  IN_PROGRESS: 'bg-[#cfdcf5]',
  DONE: 'bg-[#cdeadb]',
};

export function StatusBadge({ task }: { task: Pick<Task, 'status' | 'isOverdue'> }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={`badge ${STATUS_BG[task.status]}`}>
        <i className="h-1.5 w-1.5 rounded-full bg-ink" />
        {STATUS_LABEL[task.status]}
      </span>
      {task.isOverdue && (
        <span className="badge bg-[#e6c9cf] text-red-900">
          <i className="h-1.5 w-1.5 rounded-full bg-red-800" />
          Overdue
        </span>
      )}
    </span>
  );
}

export function PriorityPill({ priority }: { priority: TaskPriority }) {
  return <span className="pill">{PRIORITY_LABEL[priority]}</span>;
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-sm rounded-xl border-[1.5px] border-ink bg-panel p-6 shadow-xl">
        <h2 id="confirm-title" className="text-lg font-extrabold">
          {title}
        </h2>
        <p className="mt-2 text-sm">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={busy} autoFocus>
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPage,
  onLimit,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (p: number) => void;
  onLimit: (l: number) => void;
}) {
  // show a window of at most 5 page buttons around the current page
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);

  const btn = 'h-8 min-w-8 rounded-md border-[1.5px] border-soft px-2 text-sm font-semibold hover:bg-chip disabled:opacity-40';
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <nav className="flex gap-1.5" aria-label="Pagination">
        <button className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          ‹
        </button>
        {pages.map((p) => (
          <button
            key={p}
            className={`${btn} ${p === page ? 'border-brand-dark bg-brand text-white hover:bg-brand' : ''}`}
            onClick={() => onPage(p)}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        ))}
        <button className={btn} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
          ›
        </button>
      </nav>
      <div className="flex items-center gap-3 text-sm font-semibold">
        <span>Total {total} data</span>
        <select className="input !w-auto !py-1.5" value={limit} onChange={(e) => onLimit(Number(e.target.value))} aria-label="Rows per page">
          {[5, 10, 20, 50].map((n) => (
            <option key={n} value={n}>
              Show {n} data
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
