'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/driver?view=login');
  }, [router]);

  return (
    <main className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
      <p className="text-white text-sm font-bold animate-pulse">🚖 Redirecionando para o acesso XamaCar...</p>
    </main>
  );
}