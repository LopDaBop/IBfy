export function Logo({ className, mono }: { className?: string; mono?: boolean }) {
  const bg = mono ? 'rgba(255,255,255,.95)' : '#ff8a1f';
  const fg = mono ? 'rgba(0,0,0,.55)' : '#121212';
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="32" fill={bg} />
      <path d="M17 20v24c5-2 10-2 15 1V21c-5-3-10-3-15-1Zm30 0v24c-5-2-10-2-15 1V21c5-3 10-3 15-1Z" fill={fg} />
      <rect x="21" y="27" width="3" height="10" rx="1.5" fill={bg} />
      <rect x="26" y="24" width="3" height="16" rx="1.5" fill={bg} />
      <rect x="35" y="25" width="3" height="14" rx="1.5" fill={bg} />
      <rect x="40" y="29" width="3" height="7" rx="1.5" fill={bg} />
    </svg>
  );
}
