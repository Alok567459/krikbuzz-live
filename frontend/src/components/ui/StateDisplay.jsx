import { Button } from './Button.jsx';
import { Card } from './Card.jsx';

export function LoadingState({ message = 'Loading match centre...' }) {
  return (
    <Card className="flex flex-col items-center justify-center py-10 text-center">
      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      <p className="text-sm text-slate-300">{message}</p>
    </Card>
  );
}

export function EmptyState({
  title = 'No live matches available',
  description = 'Matches and ball-by-ball commentary will appear here once scheduled.',
  actionLabel,
  onAction,
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-10 text-center">
      <p className="text-base font-semibold text-slate-100">{title}</p>
      <p className="mt-1 max-w-md text-sm text-slate-400">{description}</p>
      {actionLabel && onAction ? (
        <Button variant="secondary" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </Card>
  );
}

export function ErrorState({
  title = 'Unable to connect to Krikbuzz Live API',
  message = 'Check that the backend server is running and CORS is configured.',
  onRetry,
}) {
  return (
    <Card className="border-rose-500/40 bg-rose-950/20 py-8 text-center">
      <p className="text-base font-semibold text-rose-300">{title}</p>
      <p className="mt-1 text-sm text-rose-200/80">{message}</p>
      {onRetry ? (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Retry Connection
        </Button>
      ) : null}
    </Card>
  );
}
