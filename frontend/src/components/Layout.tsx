import { FormEvent, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 border-r-[3px] px-5 py-3 text-sm font-semibold ${
    isActive ? 'border-ink bg-chip font-bold' : 'border-transparent hover:bg-chip/60'
  }`;

export default function Layout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/tasks?search=${encodeURIComponent(q.trim())}`);
  };

  const onLogout = () => {
    logout();
    toast.info('You have been logged out');
    navigate('/login');
  };

  return (
    <div className="min-h-screen p-0 sm:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1500px] overflow-hidden border-2 border-ink bg-canvas sm:rounded-lg">
        {/* Sidebar */}
        <aside
          className={`${menuOpen ? 'block' : 'hidden'} fixed inset-y-0 left-0 z-30 w-56 shrink-0 border-r border-soft bg-panel md:static md:block`}
        >
          <div className="flex h-[70px] items-center justify-between border-b border-soft px-5">
            <span className="text-2xl font-extrabold">
              <span className="text-brand">◐</span> Atlas
            </span>
            <button className="text-xl md:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu">
              ×
            </button>
          </div>
          <nav className="mt-2" onClick={() => setMenuOpen(false)}>
            <NavLink to="/" end className={linkClass}>
              <span aria-hidden>▦</span> Dashboard
            </NavLink>
            <NavLink to="/tasks" className={linkClass}>
              <span aria-hidden>☑</span> Tasks
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/users" className={linkClass}>
                <span aria-hidden>☺</span> Users
              </NavLink>
            )}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="flex min-h-[70px] flex-wrap items-center justify-between gap-3 border-b border-soft px-4 py-2 sm:px-6">
            <div className="flex items-center gap-3">
              <button className="btn btn-sm md:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
                ☰
              </button>
              <form onSubmit={onSearch} className="hidden sm:block">
                <input
                  className="input !w-72"
                  placeholder="Search tasks..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Search tasks"
                />
              </form>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/tasks/new" className="btn btn-sm">
                + Create New
              </Link>
              <div className="flex items-center gap-2.5 border-l border-soft pl-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sm font-bold text-white">
                  {user?.name[0]?.toUpperCase()}
                </span>
                <div className="hidden leading-tight sm:block">
                  <div className="text-sm font-bold">{user?.name}</div>
                  <div className="text-xs">{user?.role === 'ADMIN' ? 'Administrator' : 'User'}</div>
                </div>
                <button className="btn btn-sm" onClick={onLogout}>
                  Logout
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
