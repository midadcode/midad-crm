import { animate, motion, useInView, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export function cx(...parts: Array<string | false | null | undefined>): string {
    return parts.filter(Boolean).join(' ');
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'ghost' | 'danger' | 'soft';
    size?: 'sm' | 'md';
    busy?: boolean;
};

export function Button({ variant = 'primary', size = 'md', busy, className, children, disabled, ...rest }: ButtonProps) {
    const styles = {
        primary: 'bg-ink text-paper hover:bg-graphite-2 active:bg-black',
        soft: 'bg-ink/[0.06] text-ink hover:bg-ink/10',
        ghost: 'text-muted hover:bg-ink/[0.06] hover:text-ink',
        danger: 'text-clay hover:bg-clay/10',
    }[variant];

    return (
        <button
            {...rest}
            disabled={disabled || busy}
            className={cx(
                'focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
                size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
                styles,
                className,
            )}
        >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {children}
        </button>
    );
}

export function Skeleton({ className }: { className?: string }) {
    return <div className={cx('shimmer rounded-md', className)} />;
}

export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const visible = useInView(ref, { once: true });
    const motionValue = useMotionValue(0);
    const text = useTransform(motionValue, (n) => format(Math.round(n)));

    useEffect(() => {
        if (!visible) return;
        const controls = animate(motionValue, value, { duration: 1.1, ease: [0.16, 1, 0.3, 1] });
        return () => controls.stop();
    }, [visible, value, motionValue]);

    useEffect(() => text.on('change', (v) => ref.current && (ref.current.textContent = v)), [text]);

    return (
        <span ref={ref} className="tabular-nums">
            {format(0)}
        </span>
    );
}

export function PageHeader({
    title,
    subtitle,
    actions,
}: {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
}) {
    return (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-8">
            <div>
                <h1 className="font-display text-[34px] leading-none tracking-tight text-ink md:text-[42px] [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-[28px] [html[lang=ar]_&]:font-semibold md:[html[lang=ar]_&]:text-[34px]">
                    {title}
                </h1>
                {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
    );
}

const toneStyles: Record<string, string> = {
    neutral: 'bg-ink/[0.06] text-muted',
    slate: 'bg-slate/12 text-slate',
    teal: 'bg-teal/12 text-teal',
    ochre: 'bg-ochre/14 text-ochre',
    clay: 'bg-clay/12 text-clay',
    moss: 'bg-moss/14 text-moss',
    pencil: 'bg-pencil/25 text-[#7a5a00]',
};

export function Badge({ tone = 'neutral', children, dot, outline }: { tone?: keyof typeof toneStyles; children: ReactNode; dot?: boolean; outline?: boolean }) {
    return (
        <span
            className={cx(
                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
                toneStyles[tone],
                outline && '!bg-transparent ring-1 ring-inset ring-current/35',
            )}
        >
            {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
            {children}
        </span>
    );
}

export const stageTone = (kind: string, position: number): keyof typeof toneStyles => {
    if (kind === 'won') return 'moss';
    if (kind === 'lost') return 'clay';
    return (['slate', 'teal', 'ochre', 'pencil'] as const)[(position - 1) % 4];
};

export const stageColor = (kind: string, position: number): string => {
    if (kind === 'won') return 'var(--color-moss)';
    if (kind === 'lost') return 'var(--color-clay)';
    return ['var(--color-slate)', 'var(--color-teal)', 'var(--color-ochre)', 'var(--color-pencil-deep)'][(position - 1) % 4];
};

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => Array.from(w)[0])
        .join('')
        .toUpperCase();
    const hue = Array.from(name).reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

    return (
        <span
            className="grid shrink-0 place-items-center rounded-full font-semibold text-white/95"
            style={{
                width: size,
                height: size,
                fontSize: size * 0.38,
                background: `hsl(${hue} 28% 38%)`,
            }}
        >
            {initials}
        </span>
    );
}

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div {...rest} className={cx('rounded-2xl border border-line bg-card', className)}>
            {children}
        </div>
    );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
    return (
        <div className="grid place-items-center gap-4 px-6 py-14 text-center">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden>
                <rect x="8" y="14" width="48" height="38" rx="6" stroke="var(--color-line-strong)" strokeWidth="2" />
                <path d="M8 26h48" stroke="var(--color-line-strong)" strokeWidth="2" />
                <path d="M20 38h14M20 45h22" stroke="var(--color-pencil)" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <p className="max-w-xs text-sm text-muted">{text}</p>
            {action}
        </div>
    );
}

export function Reveal({ children, index = 0, className }: { children: ReactNode; index?: number; className?: string }) {
    return (
        <motion.div
            className={className}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.06, ease: [0.16, 1, 0.3, 1] }}
        >
            {children}
        </motion.div>
    );
}
