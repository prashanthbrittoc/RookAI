import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from './ui';
import Logo from '../images/rook.png'

const navClass = ({ isActive }) =>
  `rounded-full px-5 py-2 text-sm font-medium transition ${isActive ? 'bg-accent text-white shadow-sm' : 'text-ink hover:bg-accent-soft'}`;

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex gap-2 justify-center items-center">
            <img className="h-9 w-9" src={Logo} alt="Logo" />
            <Link to="/" className="font-serif text-xl font-bold">RookAI</Link>
          </div>
          <nav className="flex items-center gap-2">
            <NavLink to="/" end className={navClass}>Home</NavLink>
            {/* Add more links the same way, e.g. <NavLink to="/about" className={navClass}>About</NavLink> */}
            <span className="ml-3 hidden text-sm text-muted sm:inline">{user.email}</span>
            <Button variant="outline" className="ml-1 py-2 text-sm" onClick={logout}>Log out</Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10"><Outlet /></main>
    </div>
  );
}