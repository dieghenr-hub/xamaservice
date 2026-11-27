import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0b1120] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center">
        <div className="flex items-center justify-center gap-2.5 text-3xl font-extrabold text-slate-900">
          <span role="img" aria-label="XamaCar">🚖</span>
          <span>XamaCar</span>
        </div>
        <p className="mt-1.5 text-xs font-semibold tracking-[0.2em] text-slate-500 uppercase">
          PORTAL OPERACIONAL
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/login"
            className="w-full py-3.5 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base transition"
          >
            Entrar
          </Link>
          <Link
            href="/login"
            className="w-full py-3.5 px-6 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-semibold text-base transition"
          >
            Cadastro
          </Link>
        </div>
      </div>
    </main>
  );
}