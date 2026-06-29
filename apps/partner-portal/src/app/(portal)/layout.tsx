'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut } from 'lucide-react';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('partner_access_token');
    if (!token) {
      router.replace('/auth/login');
    } else {
      setReady(true);
    }
  }, [router]);

  function logout() {
    localStorage.removeItem('partner_access_token');
    localStorage.removeItem('partner_refresh_token');
    localStorage.removeItem('partner_scope');
    router.push('/auth/login');
  }

  if (!ready) return null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="h-14 bg-white border-b border-slate-200 flex items-center px-6 gap-4">
        <span className="font-bold text-indigo-600">DevTaskHub</span>
        <span className="text-slate-300">|</span>
        <span className="text-sm text-slate-500">Partner Portal</span>
        <nav className="flex items-center gap-4 ml-6">
          <Link href="/tasks" className="text-sm text-slate-600 hover:text-slate-900">
            My Tasks
          </Link>
        </nav>
        <div className="ml-auto">
          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </header>
      <main className="flex-1 container mx-auto max-w-4xl py-8 px-4">
        {children}
      </main>
    </div>
  );
}
