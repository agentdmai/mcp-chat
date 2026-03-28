import { ChevronDown } from 'lucide-react';

interface NewMessagesPillProps {
  visible: boolean;
  onClick: () => void;
}

export default function NewMessagesPill({ visible, onClick }: NewMessagesPillProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      onClick={visible ? onClick : undefined}
      className={`absolute bottom-20 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-medium px-3 py-1.5 rounded-full shadow-md cursor-pointer hover:bg-primary/90 transition-opacity duration-200 flex items-center gap-1 ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
    >
      <ChevronDown size={14} />
      New messages
    </div>
  );
}
