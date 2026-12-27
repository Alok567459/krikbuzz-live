import { Header } from './Header.jsx';

export function Layout({ apiStatus, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <Header apiStatus={apiStatus} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="border-t border-sand bg-cream/60 py-5 text-center text-xs text-charcoal-subtle">
        Krikbuzz Live • Warm, Real-Time Cricket Match Centre with Grounded AI
      </footer>
    </div>
  );
}
