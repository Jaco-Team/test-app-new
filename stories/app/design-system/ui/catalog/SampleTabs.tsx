import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import './Samples.scss';

interface SampleTabsProps<T extends string> {
  label: string;
  options: Record<T, string>;
  selected: T;
  onSelect: (key: T) => void;
}

export function SampleTabs<T extends string>({
  label,
  options,
  selected,
  onSelect,
}: SampleTabsProps<T>) {
  const mobile = useHomeMobileLayout();
  const keys = Object.keys(options) as T[];
  if (mobile && keys.length > 4) {
    return (
      <select
        className="ds-market-selector"
        aria-label={label}
        value={selected}
        onChange={(event) => onSelect(event.target.value as T)}
      >
        {keys.map((key) => (
          <option key={key} value={key}>
            {options[key]}
          </option>
        ))}
      </select>
    );
  }
  return (
    <div className="ds-market-tabs" role="group" aria-label={label}>
      {keys.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === selected}
          onClick={() => onSelect(key)}
        >
          {options[key]}
        </button>
      ))}
    </div>
  );
}
