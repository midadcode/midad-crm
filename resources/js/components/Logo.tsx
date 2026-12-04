export function PencilMark({ size = 28 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
            <rect width="32" height="32" rx="9" fill="var(--color-pencil)" />
            <path d="M9 23l1.2-4.6L20.4 8.2a1.6 1.6 0 012.3 0l1.1 1.1a1.6 1.6 0 010 2.3L13.6 21.8 9 23z" fill="var(--color-night)" />
            <path d="M18.6 10l3.4 3.4" stroke="var(--color-pencil)" strokeWidth="1.6" />
        </svg>
    );
}

export function Wordmark({ light = false }: { light?: boolean }) {
    return (
        <span className="flex items-center gap-2.5">
            <PencilMark />
            <span className={`text-[17px] font-semibold tracking-tight ${light ? 'text-cream' : 'text-ink'}`}>
                مداد
                <span className={`ms-1.5 text-[11px] font-medium tracking-[0.18em] ${light ? 'text-night-faint' : 'text-muted'}`}>
                    CRM
                </span>
            </span>
        </span>
    );
}
