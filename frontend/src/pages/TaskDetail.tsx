import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage, errorStatus } from '../api/client';
import { tasksApi } from '../api/services';
import type { Task, TaskStatus } from '../api/types';
import { Avatar, ConfirmDialog, ErrorBox, PageHeader, PriorityPill, Spinner, StatusBadge } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateTime, STATUS_LABEL, STATUSES } from '../utils';

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [changing, setChanging] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTask(await tasksApi.get(id!));
    } catch (err) {
      setError({ status: errorStatus(err), message: errorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (status: TaskStatus) => {
    if (!task || status === task.status) return;
    setChanging(true);
    try {
      setTask(await tasksApi.setStatus(task.id, status));
      toast.success(`Status changed to ${STATUS_LABEL[status]}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setChanging(false);
    }
  };

  const remove = async () => {
    if (!task) return;
    setDeleting(true);
    try {
      await tasksApi.remove(task.id);
      toast.success('Task deleted');
      navigate('/tasks');
    } catch (err) {
      toast.error(errorMessage(err));
      setConfirmOpen(false);
      setDeleting(false);
    }
  };

  if (loading) return <Spinner />;
  if (error) {
    const msg =
      error.status === 404 ? 'This task does not exist (it may have been deleted).' :
      error.status === 403 ? 'You do not have access to this task.' : error.message;
    return (
      <>
        <ErrorBox message={msg} onRetry={error.status ? undefined : load} />
        <Link to="/tasks" className="btn mt-4">Back to tasks</Link>
      </>
    );
  }
  if (!task) return null;

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid gap-1 border-b border-soft py-3 sm:grid-cols-[160px_1fr] sm:gap-4">
      <dt className="text-xs font-bold uppercase tracking-wide opacity-70">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );

  return (
    <>
      <PageHeader title={task.title}>
        <Link to="/tasks" className="btn">← Back</Link>
        {task.permissions.canEdit && <Link to={`/tasks/${task.id}/edit`} className="btn">Edit</Link>}
        {task.permissions.canDelete && (
          <button className="btn btn-danger" onClick={() => setConfirmOpen(true)}>Delete</button>
        )}
      </PageHeader>

      <div className="card max-w-3xl p-5 sm:p-6">
        <dl>
          {row('Status', (
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge task={task} />
              {task.permissions.canChangeStatus && (
                <select
                  className="input !w-auto !py-1"
                  value={task.status}
                  disabled={changing}
                  onChange={(e) => changeStatus(e.target.value as TaskStatus)}
                  aria-label="Change status"
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              )}
            </div>
          ))}
          {row('Priority', <PriorityPill priority={task.priority} />)}
          {row('Due date', formatDate(task.dueDate))}
          {row('Assignee', task.assignee ? <span className="inline-flex items-center gap-2"><Avatar name={task.assignee.name} />{task.assignee.name}</span> : 'Unassigned')}
          {row('Created by', task.creator?.name ?? '-')}
          {row('Created', formatDateTime(task.createdAt))}
          {row('Last updated', formatDateTime(task.updatedAt))}
          {row('Description', task.description ? <p className="whitespace-pre-wrap">{task.description}</p> : <span className="opacity-60">No description</span>)}
        </dl>
      </div>

      {confirmOpen && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${task.title}" will be permanently deleted. This cannot be undone.`}
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  );
}
