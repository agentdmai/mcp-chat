import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface AuthTokenInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

export default function AuthTokenInput({ value, onChange, disabled }: AuthTokenInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={disabled}
        placeholder="API key (adm_...)"
        className={`w-full px-3 py-2 pr-10 text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring bg-background text-foreground ${
          disabled ? 'bg-secondary text-muted-foreground cursor-not-allowed' : ''
        }`}
      />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Hide API key' : 'Show API key'}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
