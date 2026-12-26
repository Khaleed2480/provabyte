// A clock with one quarter burned: the review window, which is the whole product.
export default function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13.5" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M16 16V7a9 9 0 0 1 9 9z" fill="currentColor" />
    </svg>
  );
}
