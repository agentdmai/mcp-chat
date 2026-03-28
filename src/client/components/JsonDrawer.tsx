import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { RequestLogEntry } from '../types/index';
import '../styles/json-highlight.css';

interface JsonDrawerProps {
  entry: RequestLogEntry | null;
  loading: boolean;
  onClose: () => void;
}

function highlightJson(json: string): string {
  return json
    .replace(/"([^"]+)":/g, '<span class="json-key">"$1"</span>:')
    .replace(/: "([^"]*)"(,?)/g, ': <span class="json-string">"$1"</span>$2')
    .replace(/: (\d+\.?\d*)(,?)/g, ': <span class="json-literal">$1</span>$2')
    .replace(/: (true|false)(,?)/g, ': <span class="json-literal">$1</span>$2')
    .replace(/: (null)(,?)/g, ': <span class="json-null">$1</span>$2');
}

export default function JsonDrawer({ entry, loading, onClose }: JsonDrawerProps) {
  const [copiedSection, setCopiedSection] = useState<'request' | 'response' | null>(null);
  const isOpen = loading || entry !== null;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  async function handleCopy(section: 'request' | 'response') {
    if (!entry) return;
    const text = section === 'request'
      ? JSON.stringify(entry.request, null, 2)
      : JSON.stringify(entry.response, null, 2);
    await navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2000);
  }

  if (!isOpen) return null;

  const requestJson = entry ? JSON.stringify(entry.request, null, 2) : '';
  const responseJson = entry ? JSON.stringify(entry.response, null, 2) : '';

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`fixed right-0 top-0 bottom-0 w-[480px] z-50 bg-card border-l border-border shadow-xl overflow-y-auto transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground">Raw JSON</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground"
            aria-label="Close JSON drawer"
          >
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <span className="text-sm text-muted-foreground animate-pulse">Loading...</span>
          </div>
        ) : entry ? (
          <div className="p-4 space-y-6">
            {/* Request section */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-muted-foreground">Request</h3>
                <button
                  onClick={() => handleCopy('request')}
                  className={`text-xs cursor-pointer ${
                    copiedSection === 'request' ? 'text-green-600' : 'text-primary hover:text-primary/80'
                  }`}
                >
                  <span aria-live="polite">
                    {copiedSection === 'request' ? 'Copied!' : 'Copy'}
                  </span>
                </button>
              </div>
              {requestJson ? (
                <pre className="bg-[#0d1117] rounded-lg p-4 mt-2 overflow-x-auto border border-border">
                  <code
                    className="font-mono text-[13px] leading-relaxed text-slate-300"
                    dangerouslySetInnerHTML={{ __html: highlightJson(requestJson) }}
                  />
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground italic mt-2">No request data captured</p>
              )}
            </div>

            {/* Response section */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-muted-foreground">Response</h3>
                <button
                  onClick={() => handleCopy('response')}
                  className={`text-xs cursor-pointer ${
                    copiedSection === 'response' ? 'text-green-600' : 'text-primary hover:text-primary/80'
                  }`}
                >
                  <span aria-live="polite">
                    {copiedSection === 'response' ? 'Copied!' : 'Copy'}
                  </span>
                </button>
              </div>
              {responseJson ? (
                <pre className="bg-[#0d1117] rounded-lg p-4 mt-2 overflow-x-auto border border-border">
                  <code
                    className="font-mono text-[13px] leading-relaxed text-slate-300"
                    dangerouslySetInnerHTML={{ __html: highlightJson(responseJson) }}
                  />
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground italic mt-2">No response data captured</p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
