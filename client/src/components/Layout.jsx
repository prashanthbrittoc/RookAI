import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from './ui';

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold"><img className="h-20 w-20" src="../images/rook.png" alt="Logo" />RookAI</Link>
          <div className="flex items-center gap-3 text-sm text-slate-400">
            <span>{user.email}</span>
            <Button className="bg-slate-700 hover:bg-slate-600" onClick={logout}>Log out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8"><Outlet /></main>
    </div>
  );
}