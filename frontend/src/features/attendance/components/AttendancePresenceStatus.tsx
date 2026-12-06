interface AttendancePresenceStatusProps {
  isPresent: boolean
}

export function AttendancePresenceStatus({
  isPresent,
}: AttendancePresenceStatusProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
    >
      {isPresent ? (
        <svg
          className="size-4 shrink-0 text-success"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="9" />
          <path d="m6 10 2.5 2.5L14 7" />
        </svg>
      ) : (
        <span
          className={`inline-block size-2 shrink-0 rounded-full ${isPresent ? 'bg-success' : 'bg-muted-foreground/40'}`}
          aria-hidden="true"
        />
      )}
      {isPresent ? 'Obecny' : 'Nieobecny'}
    </span>
  )
}
