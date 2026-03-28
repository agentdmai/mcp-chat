interface StatusBarProps {
  toolCount: number;
  resourceCount: number;
  pushStatus?: 'unknown' | 'active';
}

export default function StatusBar({ toolCount, resourceCount, pushStatus }: StatusBarProps) {
  if (toolCount === 0 && resourceCount === 0) return null;

  return (
    <div className="px-6 py-2">
      <span className="text-xs text-slate-500">
        {toolCount} tools, {resourceCount} resources
      </span>
      <span className="mx-2 text-slate-300">|</span>
      {pushStatus === 'active' ? (
        <span className="inline-flex items-center gap-1 text-xs px-1 py-1 rounded bg-green-100 text-green-700">Push: Active</span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs px-1 py-1 rounded bg-slate-200 text-slate-500">Push: N/A</span>
      )}
    </div>
  );
}
