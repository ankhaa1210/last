import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { tasksApi } from '../api/services';
import type { Stats, Task } from '../api/types';
import { ErrorBox, PageHeader, PriorityPill, Spinner, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, list] = await Promise.all([
        tasksApi.stats(),
        tasksApi.list({ limit: 5, sortBy: 'createdAt', order: 'DESC' }),
      ]);
      setStats(s);
      setRecent(list.items);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = stats
    ? [
        { label: 'Total tasks', value: stats.total, to: '/tasks' },
        { label: 'To Do', value: stats.todo, to: '/tasks?status=TODO' },
        { label: 'In Progress', value: stats.inProgress, to: '/tasks?status=IN_PROGRESS' },
        { label: 'Done', value: stats.done, to: '/tasks?status=DONE' },
        { label: 'Overdue', value: stats.overdue, to: '/tasks?overdue=true', danger: stats.overdue > 0 },
      ]
    : [];

  return (
    <>
      <PageHeader title="Dashboard">
        <Link to="/tasks/new" className="btn btn-primary">
          + Create New Task
        </Link>
      </PageHeader>
      <p className="-mt-3 mb-5 text-sm font-medium">
        {user?.role === 'ADMIN' ? 'Statistics for all tasks in the system.' : 'Statistics for the tasks you created or that are assigned to you.'}
      </p>

      {loading && <Spinner />}
      {error && <ErrorBox message={error} onRetry={load} />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {cards.map((c) => (
              <button
                key={c.label}
                onClick={() => navigate(c.to)}
                className={`rounded-xl border-[1.5px] p-4 text-left transition hover:bg-chip ${c.danger ? 'border-red-700' : 'border-ink'}`}
              >
                <div className="text-sm font-semibold">{c.label}</div>
                <div className={`mt-2 text-4xl font-extrabold ${c.danger ? 'text-red-700' : ''}`}>{c.value}</div>
              </button>
            ))}
          </div>

          <h2 className="mb-3 mt-8 text-xl font-extrabold">Recent tasks</h2>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  <th className="th">Task</th>
                  <th className="th">Due date</th>
                  <th className="th">Status</th>
                  <th className="th">Priority</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((t) => (
                  <tr key={t.id}>
                    <td className="td">
                      <Link className="font-bold hover:underline" to={`/tasks/${t.id}`}>
                        {t.title}
                      </Link>
                    </td>
                    <td className="td">{formatDate(t.dueDate)}</td>
                    <td className="td"><StatusBadge task={t} /></td>
                    <td className="td"><PriorityPill priority={t.priority} /></td>
                  </tr>
                ))}
                {recent.length === 0 && (
                  <tr>
                    <td className="td text-center" colSpan={4}>
                      No tasks yet. <Link to="/tasks/new" className="font-bold underline">Create the first one</Link>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
