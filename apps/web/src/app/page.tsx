'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';

interface Org { id: string; slug: string; name: string }

export default function HomePage() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());

  const { data: orgs } = useQuery({
    queryKey: ['my-orgs'],
    queryFn: async () => {
      const { data } = await api.get('/organizations');
      return data.data as Org[];
    },
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    if (orgs === undefined) return; // still loading

    if (orgs.length === 0) {
      router.replace('/onboarding');
    } else {
      router.replace(`/${orgs[0].slug}`);
    }
  }, [orgs, isAuthenticated, router]);

  // Authenticated users see a spinner while we redirect them
  if (isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Unauthenticated — show the landing page
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-brand-900 to-brand-600 text-white">
      <div className="text-center space-y-6 px-4">
        <h1 className="text-5xl font-bold tracking-tight">DevTaskHub</h1>
        <p className="text-xl text-indigo-200 max-w-md">
          Multi-tenant project management for developer teams
        </p>
        <div className="flex gap-4 justify-center mt-8">
          <Link
            href="/auth/login"
            className="px-6 py-3 bg-white text-brand-600 font-semibold rounded-lg hover:bg-indigo-50 transition"
          >
            Sign in
          </Link>
          <Link
            href="/auth/register"
            className="px-6 py-3 border border-white text-white font-semibold rounded-lg hover:bg-white/10 transition"
          >
            Get started free
          </Link>
        </div>
      </div>
    </main>
  );
}
