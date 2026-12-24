import { Input } from '@/components/base/Input';
import { Close, Search } from '@/components/icons';

interface SearchInputProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Enter was pressed; receives the trimmed text. */
  onSearch: (text: string) => void;
  onClear: () => void;
  disabled?: boolean;
}

/** Search box of every panel: filters on Enter and supports the `%` and `_` wildcards. */
export function SearchInput({ label, value, onValueChange, onSearch, onClear, disabled }: SearchInputProps) {
  return (
    <Input
      type="text"
      size="small"
      className="ui-search-input w-full md:w-48"
      placeholder="Type and enter.."
      title={label}
      aria-label={label}
      prefixIcon={Search}
      clearIcon={Close}
      clearable
      disabled={disabled}
      value={value}
      onValueChange={onValueChange}
      onEnter={() => onSearch(value.trim())}
      onClear={onClear}
    />
  );
}
