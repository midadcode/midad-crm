import { AnimatePresence, motion } from 'motion/react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

type Toast = { id: number; text: string; tone: 'ok' | 'bad' };
type Push = (text: string, tone?: 'ok' | 'bad') => void;

const Context = createContext<Push>(() => {});
let next = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const push = useCallback<Push>((text, tone = 'ok') => {
        const id = next++;
        setToasts((list) => [...list, { id, text, tone }]);
        setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3600);
    }, []);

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
                            initial={{ opacity: 0, y: 16, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.98 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-graphite py-2.5 ps-3 pe-5 text-sm text-paper shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)]"
                        >
                            <span
                                className={`grid size-5 place-items-center rounded-full ${toast.tone === 'ok' ? 'bg-pencil text-ink' : 'bg-clay text-white'}`}
                            >
                                {toast.tone === 'ok' ? <Check size={12} strokeWidth={3} /> : <TriangleAlert size={12} />}
                            </span>
                            {toast.text}
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </Context.Provider>
    );
}

export const useToast = () => useContext(Context);
