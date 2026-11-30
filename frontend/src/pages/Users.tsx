import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/client';
import { usersApi } from '../api/services';
import type { Role, User } from '../api/types';
import { Avatar, ErrorBox, PageHeader, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils';

export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setUsers(await usersApi.list());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changeRole = async (u: User, role: Role) => {
    if (role === u.role) return;
    setSavingId(u.id);
    try {
      const updated = await usersApi.setRole(u.id, role);
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role: updated.role } : x)));
      toast.success(`${u.name} is now ${role}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <PageHeader title="Users" />
      {loading && <Spinner />}
      {error && <ErrorBox message={error} onRetry={load} />}
      {!loading && !error && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                <th className="th">ID</th>
                <th className="th">Name</th>
                <th className="th">Email</th>
                <th className="th">Registered</th>
                <th className="th">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="td">{u.id}</td>
                  <td className="td">
                    <span className="inline-flex items-center gap-2"><Avatar name={u.name} />{u.name}{u.id === me?.id && <span className="badge">You</span>}</span>
                  </td>
                  <td className="td">{u.email}</td>
                  <td className="td whitespace-nowrap">{u.createdAt ? formatDate(u.createdAt) : '-'}</td>
                  <td className="td">
                    <select
                      className="input !w-auto !py-1"
                      value={u.role}
                      disabled={savingId === u.id || u.id === me?.id}
                      title={u.id === me?.id ? 'You cannot change your own role' : undefined}
                      onChange={(e) => changeRole(u, e.target.value as Role)}
                      aria-label={`Role of ${u.name}`}
                    >
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
