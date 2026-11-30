import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { tasksApi, usersApi } from '../api/services';
import type { Assignee, TaskInput, TaskPriority, TaskStatus } from '../api/types';
import { ErrorBox, PageHeader, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { apiToDateInput, dateInputToApi, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, STATUSES } from '../utils';

interface FormState {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  assignedTo: string;
}

const EMPTY: FormState = { title: '', description: '', priority: 'MEDIUM', status: 'TODO', dueDate: '', assignedTo: '' };

/** One form for both "create" (/tasks/new) and "edit" (/tasks/:id/edit). */
export default function TaskForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [titleError, setTitleError] = useState('');
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    Promise.all([usersApi.assignees(), isEdit ? tasksApi.get(id!) : Promise.resolve(null)])
      .then(([users, task]) => {
        if (cancelled) return;
        setAssignees(users);
        if (task) {
          if (!task.permissions.canEdit) {
            setLoadError('Only the creator or an ADMIN can edit this task.');
            return;
          }
          setForm({
            title: task.title,
            description: task.description ?? '',
            priority: task.priority,
            status: task.status,
            dueDate: apiToDateInput(task.dueDate),
            assignedTo: task.assignedTo ? String(task.assignedTo) : '',
          });
        }
      })
      .catch((err) => !cancelled && setLoadError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');
    const title = form.title.trim();
    if (!title) return setTitleError('Title is required');
    if (title.length > 255) return setTitleError('Title must be at most 255 characters');
    setTitleError('');

    const payload: TaskInput = {
      title,
      description: form.description.trim() || null,
      priority: form.priority,
      dueDate: dateInputToApi(form.dueDate),
      assignedTo: form.assignedTo ? Number(form.assignedTo) : null,
    };
    if (isEdit) payload.status = form.status; // a new task always starts as TODO

    setSaving(true);
    try {
      const saved = isEdit ? await tasksApi.update(id!, payload) : await tasksApi.create(payload);
      toast.success(isEdit ? 'Task updated' : 'Task created');
      navigate(`/tasks/${saved.id}`);
    } catch (err) {
      const msg = errorMessage(err);
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner />;
  if (loadError) {
    return (
      <>
        <ErrorBox message={loadError} />
        <Link to="/tasks" className="btn mt-4">Back to tasks</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader title={isEdit ? 'Edit Task' : 'Create Task'} />
      <form onSubmit={onSubmit} className="card max-w-2xl space-y-5 p-5 sm:p-6" noValidate>
        {serverError && <ErrorBox message={serverError} />}

        <div>
          <label className="label" htmlFor="title">Title *</label>
          <input id="title" className={`input ${titleError ? 'input-error' : ''}`} value={form.title} onChange={set('title')} maxLength={300} autoFocus />
          {titleError && <p className="field-error">{titleError}</p>}
        </div>

        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" rows={5} className="input" value={form.description} onChange={set('description')} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="priority">Priority</label>
            <select id="priority" className="input" value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="dueDate">Due date</label>
            <input id="dueDate" type="date" className="input" value={form.dueDate} onChange={set('dueDate')} />
          </div>
          <div>
            <label className="label" htmlFor="assignedTo">Assignee</label>
            <select id="assignedTo" className="input" value={form.assignedTo} onChange={set('assignedTo')}>
              <option value="">Unassigned</option>
              {assignees.map((a) => <option key={a.id} value={a.id}>{a.name} (ID {a.id})</option>)}
            </select>
          </div>
          {isEdit && (
            <div>
              <label className="label" htmlFor="status">Status</label>
              <select id="status" className="input" value={form.status} onChange={set('status')}>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Link to={isEdit ? `/tasks/${id}` : '/tasks'} className="btn">Cancel</Link>
          <button className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </>
  );
}
