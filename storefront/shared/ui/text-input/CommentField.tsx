import { TextField } from '@/storefront/shared/ui/PageMaterial';

interface CommentFieldProps {
  id?: string;
  className?: string;
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  readOnly?: boolean;
}

// У многострочного поля должен оставаться нативный textarea, без маски телефона.
export function CommentField({
  onChange,
  readOnly,
  ...props
}: CommentFieldProps) {
  return (
    <TextField
      {...props}
      multiline
      maxRows={3}
      size="small"
      fullWidth
      autoComplete="off"
      slotProps={{ input: { readOnly } }}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
