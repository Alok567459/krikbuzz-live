import { Header } from './Header.jsx';

export function Layout({ apiStatus, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Header apiStatus={apiStatus} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      <footer className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-400">
        Krikbuzz Live • Real-Time Cricket Match Centre with AI
      </footer>
    </div>
  );
}
