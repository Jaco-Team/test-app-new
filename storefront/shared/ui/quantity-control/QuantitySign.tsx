// Геометрический центр знака не зависит от базовой линии шрифта кнопки.
export function QuantitySign({ sign }: { sign: 'plus' | 'minus' }) {
  const plus = sign === 'plus';
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      stroke="currentColor"
      pointerEvents="none"
    >
      <svg
        x="50%"
        y="50%"
        width="0.5em"
        height="0.5em"
        viewBox="0 0 24 24"
        overflow="visible"
      >
        <path
          d={plus ? 'M-12 0H12 M0 -12V12' : 'M-12 0H12'}
          strokeWidth={plus ? 3 : 4}
        />
      </svg>
    </svg>
  );
}
