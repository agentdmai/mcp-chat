interface StatusBarProps {
  toolCount: number;
  resourceCount: number;
}

export default function StatusBar({ toolCount, resourceCount }: StatusBarProps) {
  if (toolCount === 0 && resourceCount === 0) return null;

  return (
    <div className="px-6 py-2">
      <span className="text-xs text-slate-500">
        {toolCount} tools, {resourceCount} resources
      </span>
    </div>
  );
}
