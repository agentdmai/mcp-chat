interface StatusBarProps {
  toolCount: number;
  resourceCount: number;
  pushStatus?: 'unknown' | 'active';
}

export default function StatusBar({ toolCount, resourceCount, pushStatus }: StatusBarProps) {
  if (toolCount === 0 && resourceCount === 0) return null;

  return (
    <div className="px-6 py-2">
      <span className="text-xs text-muted-foreground">
        {toolCount} tools, {resourceCount} resources
      </span>
      <span className="mx-2 text-border">|</span>
      {pushStatus === 'active' ? (
        <span className="inline-flex items-center gap-1 text-xs px-1 py-1 rounded bg-brand-50 dark:bg-brand-950/30 text-brand-500">Push: Active</span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs px-1 py-1 rounded bg-muted text-muted-foreground">Push: N/A</span>
      )}
    </div>
  );
}
