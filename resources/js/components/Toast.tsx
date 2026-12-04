import { AnimatePresence, motion } from 'motion/react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Info, TriangleAlert, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

type Tone = 'ok' | 'bad' | 'info' | 'warn';
type Options = { action?: { label: string; onClick: () => void }; duration?: number };
type Toast = { id: number; text: string; tone: Tone } & Options;
type Push = (text: string, tone?: Tone, options?: Options) => void;

const Context = createContext<Push>(() => {});
let next = 1;

const icon: Record<Tone, ReactNode> = {
    ok: <Check size={12} strokeWidth={3} />,
    bad: <TriangleAlert size={12} />,
    info: <Info size={12} />,
    warn: <TriangleAlert size={12} />,
};
const badge: Record<Tone, string> = {
    ok: 'bg-pencil text-night',
    bad: 'bg-clay text-on-accent',
    info: 'bg-slate text-on-accent',
    warn: 'bg-ochre text-on-accent',
};

export function ToastProvider({ children }: { children: ReactNode }) {
    const { t } = useI18n();
    const [toasts, setToasts] = useState<Toast[]>([]);
    const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

    const dismiss = useCallback((id: number) => {
        clearTimeout(timers.current.get(id));
        timers.current.delete(id);
        setToasts((list) => list.filter((x) => x.id !== id));
    }, []);

    const arm = useCallback(
        (id: number, ms: number) => {
            clearTimeout(timers.current.get(id));
            timers.current.set(id, setTimeout(() => dismiss(id), ms));
        },
        [dismiss],
    );

    const push = useCallback<Push>(
        (text, tone = 'ok', options = {}) => {
            const id = next++;
            setToasts((list) => [...list.slice(-3), { id, text, tone, ...options }]);
            arm(id, options.duration ?? (options.action ? 7000 : 3600));
        },
        [arm],
    );

    const value = useMemo(() => push, [push]);

    return (
        <Context.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4 md:bottom-6"
            >
                <AnimatePresence>
                    {toasts.map((toast) => (
                        <motion.div
                            key={toast.id}
                            layout
                            role={toast.tone === 'bad' ? 'alert' : 'status'}
                            onMouseEnter={() => clearTimeout(timers.current.get(toast.id))}
                            onMouseLeave={() => arm(toast.id, 2500)}
                            initial={{ opacity: 0, y: 16, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.98 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-graphite py-2 ps-3 pe-2 text-sm text-cream shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)]"
                        >
                            <span className={`grid size-5 shrink-0 place-items-center rounded-full ${badge[toast.tone]}`}>{icon[toast.tone]}</span>
                            <span className="py-0.5">{toast.text}</span>
                            {toast.action && (
                                <button
                                    onClick={() => {
                                        toast.action!.onClick();
                                        dismiss(toast.id);
                                    }}
                                    className="focus-ring ms-1 rounded-full bg-paper/15 px-3 py-1 text-[13px] font-medium hover:bg-paper/25"
                                >
                                    {toast.action.label}
                                </button>
                            )}
                            <button
                                onClick={() => dismiss(toast.id)}
                                aria-label={t('common.close')}
                                className="focus-ring grid size-7 shrink-0 place-items-center rounded-full text-paper/75 hover:bg-paper/10 hover:text-paper"
                            >
                                <X size={14} />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </Context.Provider>
    );
}

export const useToast = () => useContext(Context);
