import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { tasksApi, usersApi } from '../api/services';
import type { Assignee, Paged, Stats, Task } from '../api/types';
import { Avatar, ConfirmDialog, ErrorBox, PageHeader, Pagination, PriorityPill, Spinner, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, STATUSES } from '../utils';

const SORTS = [
  { value: 'createdAt', label: 'Created date' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'status', label: 'Status' },
  { value: 'title', label: 'Title' },
];

export default function TaskList() {
  const { user } = useAuth();
  const toast = useToast();
  // All filters live in the URL: refresh keeps them and the dashboard can link here.
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';

  const [data, setData] = useState<Paged<Task> | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [searchInput, setSearchInput] = useState(get('search'));
  const [toDelete, setToDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const page = Number(get('page')) || 1;
  const limit = Number(get('limit')) || 10;
  const sortBy = get('sortBy') || 'createdAt';
  const order = get('order') || 'DESC';

  const update = useCallback(
    (changes: Record<string, string | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          if (!('page' in changes)) next.delete('page'); // any filter change -> back to page 1
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== (params.get('search') ?? '')) update({ search: searchInput.trim() || undefined });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // keep the box in sync when the URL changes from outside (top bar search)
  const urlSearch = params.get('search') ?? '';
  useEffect(() => setSearchInput(urlSearch), [urlSearch]);

  useEffect(() => {
    usersApi.assignees().then(setAssignees).catch(() => undefined);
  }, []);

  // load the list from the API whenever a filter or the page changes
  const query = params.toString();
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const p = new URLSearchParams(query);
    Promise.all([
      tasksApi.list({
        search: p.get('search') || undefined,
        status: p.get('status') || undefined,
        priority: p.get('priority') || undefined,
        assignedTo: p.get('assignedTo') || undefined,
        overdue: p.get('overdue') === 'true' ? true : undefined,
        sortBy: p.get('sortBy') || 'createdAt',
        order: p.get('order') || 'DESC',
        page: Number(p.get('page')) || 1,
        limit: Number(p.get('limit')) || 10,
      }),
      tasksApi.stats(),
    ])
      .then(([list, s]) => {
        if (cancelled) return;
        setData(list);
        setStats(s);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query, reloadKey]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await tasksApi.remove(toDelete.id);
      toast.success('Task deleted');
      setToDelete(null);
      // deleted the last row of the last page -> go one page back
      if (data && data.items.length === 1 && page > 1) update({ page: String(page - 1) });
      else setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(errorMessage(err));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = ['search', 'status', 'priority', 'assignedTo', 'overdue'].some((k) => get(k));
  const clearFilters = () => {
    setSearchInput('');
    setParams({}, { replace: true });
  };

  const statCards = [
    { label: 'To Do', value: stats?.todo, filter: { status: 'TODO', overdue: undefined }, active: get('status') === 'TODO' },
    { label: 'In Progress', value: stats?.inProgress, filter: { status: 'IN_PROGRESS', overdue: undefined }, active: get('status') === 'IN_PROGRESS' },
    { label: 'Completed', value: stats?.done, filter: { status: 'DONE', overdue: undefined }, active: get('status') === 'DONE' },
    { label: 'Overdue', value: stats?.overdue, filter: { status: undefined, overdue: 'true' }, active: get('overdue') === 'true' },
  ];

  return (
    <>
      <PageHeader title={user?.role === 'ADMIN' ? 'All Tasks' : 'My Tasks'}>
        <Link to="/tasks/new" className="btn btn-primary">
          + Create New Task
        </Link>
      </PageHeader>

      {/* status summary cards (click to filter) */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((c) => (
          <button
            key={c.label}
            onClick={() => update(c.active ? { status: undefined, overdue: undefined } : c.filter)}
            className={`flex items-center justify-between rounded-lg border-[1.5px] border-ink px-4 py-3 text-left text-[15px] font-medium transition hover:bg-chip ${c.active ? 'bg-chip' : ''}`}
            aria-pressed={c.active}
          >
            <span>{c.label}</span>
            <b className="text-lg">{c.value ?? '-'}</b>
          </button>
        ))}
      </div>

      {/* filters */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <input
          className="input col-span-2 md:col-span-3 xl:col-span-2"
          placeholder="Search task title..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search tasks"
        />
        <select className="input" value={get('status')} onChange={(e) => update({ status: e.target.value || undefined, overdue: undefined })} aria-label="Filter by status">
          <option value="">All Status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select className="input" value={get('priority')} onChange={(e) => update({ priority: e.target.value || undefined })} aria-label="Filter by priority">
          <option value="">All Priority</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </select>
        <select className="input" value={get('assignedTo')} onChange={(e) => update({ assignedTo: e.target.value || undefined })} aria-label="Filter by assignee">
          <option value="">All Assignees</option>
          {assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <div className="flex gap-2">
          <select className="input" value={sortBy} onChange={(e) => update({ sortBy: e.target.value })} aria-label="Sort by">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button
            className="btn px-3"
            onClick={() => update({ order: order === 'ASC' ? 'DESC' : 'ASC' })}
            aria-label={order === 'ASC' ? 'Ascending, click for descending' : 'Descending, click for ascending'}
            title={order === 'ASC' ? 'Ascending' : 'Descending'}
          >
            {order === 'ASC' ? '↑' : '↓'}
          </button>
        </div>
      </div>
      {get('overdue') === 'true' && (
        <p className="mb-3 text-sm font-semibold">Showing only overdue tasks.</p>
      )}

      {error && <ErrorBox message={error} onRetry={() => setReloadKey((k) => k + 1)} />}

      {!error && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                <th className="th">Task Title</th>
                <th className="th">Assignee</th>
                <th className="th">Due Date</th>
                <th className="th">Status</th>
                <th className="th">Priority</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((t) => (
                <tr key={t.id} className={loading ? 'opacity-50' : ''}>
                  <td className="td">
                    <Link to={`/tasks/${t.id}`} className="font-bold hover:underline">{t.title}</Link>
                  </td>
                  <td className="td">
                    {t.assignee ? (
                      <span className="inline-flex items-center gap-2"><Avatar name={t.assignee.name} />{t.assignee.name}</span>
                    ) : (
                      <span className="opacity-60">Unassigned</span>
                    )}
                  </td>
                  <td className="td whitespace-nowrap">{formatDate(t.dueDate)}</td>
                  <td className="td"><StatusBadge task={t} /></td>
                  <td className="td"><PriorityPill priority={t.priority} /></td>
                  <td className="td">
                    <div className="flex justify-end gap-1.5">
                      <Link to={`/tasks/${t.id}`} className="btn btn-sm">View</Link>
                      {t.permissions.canEdit && <Link to={`/tasks/${t.id}/edit`} className="btn btn-sm">Edit</Link>}
                      {t.permissions.canDelete && (
                        <button className="btn btn-sm border-red-700 text-red-800 hover:bg-red-100" onClick={() => setToDelete(t)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && data?.items.length === 0 && (
                <tr>
                  <td className="td py-10 text-center" colSpan={6}>
                    <p className="font-semibold">{hasFilters ? 'No tasks match your filters.' : 'There are no tasks yet.'}</p>
                    {hasFilters ? (
                      <button className="btn btn-sm mt-3" onClick={clearFilters}>Clear filters</button>
                    ) : (
                      <Link to="/tasks/new" className="btn btn-primary btn-sm mt-3">Create the first task</Link>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {loading && !data && <Spinner />}
        </div>
      )}

      {data && !error && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          limit={limit}
          onPage={(p) => update({ page: String(p) })}
          onLimit={(l) => update({ limit: String(l) })}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${toDelete.title}" will be permanently deleted. This cannot be undone.`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
