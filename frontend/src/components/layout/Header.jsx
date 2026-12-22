import { Badge } from '../ui/Badge.jsx';

const NAV_ITEMS = [
  { id: 'match-centre', label: 'Match Centre' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predictions', label: 'Predictions' },
  { id: 'ai-insights', label: 'AI Insights' },
];

export function Header({ activeTab, onSelectTab, apiStatus }) {
  const statusBadge =
    apiStatus === 'ok'
      ? { variant: 'success', text: 'API Online' }
      : apiStatus === 'error'
        ? { variant: 'danger', text: 'API Offline' }
        : { variant: 'warning', text: 'Checking API' };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 font-bold text-slate-950">
            KL
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">Krikbuzz Live</h1>
            <p className="text-xs text-slate-400">Real-Time Cricket Match Centre</p>
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <Badge variant={statusBadge.variant}>
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {statusBadge.text}
        </Badge>
      </div>
    </header>
  );
}
