// The way on: drawn after a row or a button that leads somewhere. Each place
// gives it its size.
export function Arrow({ className }: { className?: string | undefined }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
