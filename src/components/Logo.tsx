export function Logo({ className, mono }: { className?: string; mono?: boolean }) {
  const bg = mono ? 'rgba(255,255,255,.95)' : '#ff8a1f';
  const fg = mono ? 'rgba(0,0,0,.55)' : '#121212';
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="32" fill={bg} />
      <g transform="rotate(7.5 32 32)" fill="none" stroke={fg} strokeLinecap="round">
        <path d="M13.5 25.5 Q32 18 50.5 25.5" strokeWidth="5.4" />
        <path d="M16 35 Q32 28.5 48 35" strokeWidth="4.5" />
        <path d="M18.5 44 Q32 38.5 45.5 44" strokeWidth="3.8" />
      </g>
    </svg>
  );
}
