import { Button } from './Button.jsx';
import { Card } from './Card.jsx';

export function LoadingState({ message = 'Loading match centre...' }) {
  return (
    <Card className="flex flex-col items-center justify-center py-14 text-center">
      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-forest border-t-transparent" />
      <p className="text-sm font-medium text-charcoal-muted">{message}</p>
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
    <Card className="flex flex-col items-center justify-center py-14 text-center">
      <p className="font-display text-lg font-semibold text-charcoal">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-charcoal-muted">{description}</p>
      {actionLabel && onAction ? (
        <Button variant="secondary" className="mt-5" onClick={onAction}>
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
    <Card className="border-rose-200 bg-rose-50/70 py-10 text-center">
      <p className="font-display text-lg font-semibold text-rose-900">{title}</p>
      <p className="mt-1.5 text-sm text-rose-700">{message}</p>
      {onRetry ? (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Retry Connection
        </Button>
      ) : null}
    </Card>
  );
}
