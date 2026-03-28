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
    .replace(/&quot;([^&]+)&quot;:/g, '"<span class="text-purple-600">$1</span>":')
    .replace(/"([^"]+)":/g, '"<span class="text-purple-600">$1</span>":')
    .replace(/: "([^"]*)"(,?)/g, ': "<span class="text-green-600">$1</span>"$2')
    .replace(/: (\d+\.?\d*)(,?)/g, ': <span class="text-blue-600">$1</span>$2')
    .replace(/: (true|false|null)(,?)/g, ': <span class="text-amber-600">$1</span>$2');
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
      <div className="border-t border-slate-200 my-2" />
      <div className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">Resources</div>
      {RESOURCE_URIS.map(uri => (
        <div key={uri}>
          <button
            className="flex items-center gap-2 px-4 py-1 text-sm text-slate-700 cursor-pointer hover:bg-slate-50 w-full text-left"
            onClick={() => toggle(uri)}
            aria-expanded={!!expanded[uri]}
          >
            <ChevronRight
              size={14}
              className={`transition-transform duration-150 ${expanded[uri] ? 'rotate-90' : ''}`}
            />
            <span className="font-mono text-xs text-slate-500">{displayName(uri)}</span>
          </button>
          {expanded[uri] && (
            <div className="px-4 py-2 ml-4">
              {loading[uri] && <p className="text-xs text-slate-400 animate-pulse">Loading...</p>}
              {errors[uri] && (
                <p className="text-xs text-red-500">
                  {errors[uri]} &mdash;{' '}
                  <button className="text-blue-600 hover:text-blue-700 underline" onClick={() => fetchResource(uri)}>
                    retry
                  </button>
                </p>
              )}
              {content[uri] && (
                <div className="bg-slate-50 rounded-lg p-3 overflow-x-auto border border-slate-200">
                  <pre>
                    <code
                      className="font-mono text-[13px] leading-relaxed text-slate-800"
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
