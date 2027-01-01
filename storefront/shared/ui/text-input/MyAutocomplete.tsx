import { Autocomplete, TextField } from '@/storefront/shared/ui/PageMaterial';

type Street = { name: string; title?: string };

interface StreetInputProps {
  data: Street[];
  inputValue: string;
  onInputValueChange: (value: string) => void;
  onChange: (option: Street) => void;
  onCommit: () => void;
  name?: string;
  className?: string;
  label?: string;
  placeholder: string;
  matches: boolean;
  variant?: 'outlined' | 'standard';
}

export default function MyAutocomplete({
  data,
  inputValue,
  onInputValueChange,
  onChange,
  onCommit,
  name = 'customField',
  className,
  label,
  placeholder,
  matches,
  variant = 'outlined',
}: StreetInputProps) {
  return (
    <Autocomplete<Street, false, false, true>
      freeSolo
      handleHomeEndKeys
      clearText="Очистить"
      options={data}
      filterOptions={(options) => options}
      inputValue={inputValue}
      value={inputValue || null}
      getOptionLabel={(option) =>
        typeof option === 'string' ? option : option.name
      }
      onInputChange={(_, text, reason) => {
        if (reason === 'input' || reason === 'clear') onInputValueChange(text);
      }}
      onChange={(_, option, reason) => {
        if (option && typeof option === 'object') onChange(option);
        else if (reason !== 'clear') onCommit();
      }}
      onBlur={(event) => {
        if (event.target instanceof HTMLInputElement) onCommit();
      }}
      onKeyDown={(event) => {
        if (
          event.key !== 'Enter' ||
          !(event.target instanceof HTMLInputElement) ||
          event.target.getAttribute('aria-activedescendant')
        )
          return;
        event.preventDefault();
        event.defaultMuiPrevented = true;
        onCommit();
      }}
      slotProps={{
        paper: { className: matches ? 'autocompleteMobile' : 'autocompletePC' },
      }}
      renderOption={({ key, ...props }, option) => (
        <li key={key} {...props}>
          <span>{option.name}</span>
          {option.title && <span>{option.title}</span>}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          size="small"
          name={name}
          autoComplete={name}
          placeholder={placeholder}
          variant={variant}
          className={className}
        />
      )}
    />
  );
}
