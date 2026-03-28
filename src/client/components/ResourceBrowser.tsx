import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useApi } from '../hooks/useApi';

const RESOURCE_URIS = ['agentdm://agents', 'agentdm://channels', 'agentdm://my-skills'];

function displayName(uri: string): string {
  return uri.split('://')[1] ?? uri;
}

function highlightJson(json: string): string {
  // Escape HTML first to prevent XSS from any embedded HTML-like content
  const escaped = json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/&quot;([^&]+)&quot;:/g, '"<span class="text-purple-400">$1</span>":')
    .replace(/"([^"]+)":/g, '"<span class="text-purple-400">$1</span>":')
    .replace(/: "([^"]*)"(,?)/g, ': "<span class="text-green-400">$1</span>"$2')
    .replace(/: (\d+\.?\d*)(,?)/g, ': <span class="text-blue-400">$1</span>$2')
    .replace(/: (true|false|null)(,?)/g, ': <span class="text-amber-400">$1</span>$2');
}

export default function ResourceBrowser() {
  const api = useApi();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [content, setContent] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  async function fetchResource(uri: string) {
    setLoading(prev => ({ ...prev, [uri]: true }));
    setErrors(prev => ({ ...prev, [uri]: null }));
    const result = await api.readResource(uri);
    if (result.error) {
      setErrors(prev => ({ ...prev, [uri]: 'Failed to load resource' }));
    } else if (result.contents && result.contents.length > 0) {
      // Pitfall 3: text is already pretty-printed, use directly
      setContent(prev => ({ ...prev, [uri]: result.contents[0].text }));
    }
    setLoading(prev => ({ ...prev, [uri]: false }));
  }

  function toggle(uri: string) {
    const isExpanding = !expanded[uri];
    setExpanded(prev => ({ ...prev, [uri]: isExpanding }));
    // Lazy-load: only fetch on first expand when no cached content
    if (isExpanding && !content[uri]) {
      fetchResource(uri);
    }
  }

  return (
    <div>
      <div className="border-t border-border my-2" />
      <div className="px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Resources</div>
      {RESOURCE_URIS.map(uri => (
        <div key={uri}>
          <button
            className="flex items-center gap-2 px-4 py-1 text-sm text-secondary-foreground cursor-pointer hover:bg-accent w-full text-left"
            onClick={() => toggle(uri)}
            aria-expanded={!!expanded[uri]}
          >
            <ChevronRight
              size={14}
              className={`transition-transform duration-150 ${expanded[uri] ? 'rotate-90' : ''}`}
            />
            <span className="font-mono text-xs text-muted-foreground">{displayName(uri)}</span>
          </button>
          {expanded[uri] && (
            <div className="px-4 py-2 ml-4">
              {loading[uri] && <p className="text-xs text-muted-foreground animate-pulse">Loading...</p>}
              {errors[uri] && (
                <p className="text-xs text-destructive">
                  {errors[uri]} &mdash;{' '}
                  <button className="text-primary hover:text-primary/80 underline" onClick={() => fetchResource(uri)}>
                    retry
                  </button>
                </p>
              )}
              {content[uri] && (
                <div className="bg-[#0d1117] rounded-lg p-3 overflow-x-auto border border-border">
                  <pre>
                    <code
                      className="font-mono text-[13px] leading-relaxed text-slate-300"
                      dangerouslySetInnerHTML={{ __html: highlightJson(content[uri]) }}
                    />
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
