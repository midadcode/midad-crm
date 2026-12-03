import { AnimatePresence, motion } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function Drawer({
    open,
    title,
    onClose,
    children,
    wide,
}: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
    wide?: boolean;
}) {
    const { dir, t } = useI18n();

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [open, onClose]);

    const fromStart = dir === 'rtl' ? '-100%' : '100%';

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[70]">
                    <motion.div
                        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                    />
                    <motion.aside
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        className={`absolute inset-y-0 end-0 flex w-full ${wide ? 'max-w-[620px]' : 'max-w-[460px]'} flex-col bg-paper shadow-[0_0_60px_-10px_rgb(0_0_0/0.35)] max-md:inset-x-0 max-md:top-10 max-md:max-w-none max-md:rounded-t-3xl`}
                        initial={{ x: fromStart, opacity: 0.6 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: fromStart, opacity: 0.6 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                    >
                        <header className="flex items-center justify-between border-b border-line px-6 py-4">
                            <h2 className="text-lg font-semibold">{title}</h2>
                            <button
                                onClick={onClose}
                                aria-label={t('common.close')}
                                className="focus-ring grid size-9 place-items-center rounded-lg text-muted transition hover:bg-ink/[0.06] hover:text-ink"
                            >
                                <X size={18} />
                            </button>
                        </header>
                        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
                    </motion.aside>
                </div>
            )}
        </AnimatePresence>
    );
}

export function ConfirmDialog({
    open,
    text,
    confirmLabel,
    busy,
    onConfirm,
    onCancel,
}: {
    open: boolean;
    text: string;
    confirmLabel: string;
    busy?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const { t } = useI18n();

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[75] grid place-items-center p-5">
                    <motion.div
                        className="absolute inset-0 bg-ink/45"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onCancel}
                    />
                    <motion.div
                        role="alertdialog"
                        className="relative w-full max-w-sm rounded-2xl bg-card p-6 shadow-2xl"
                        initial={{ opacity: 0, scale: 0.94, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    >
                        <p className="text-[15px] leading-relaxed">{text}</p>
                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                onClick={onCancel}
                                className="focus-ring h-10 rounded-lg px-4 text-sm font-medium text-muted hover:bg-ink/[0.06]"
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                onClick={onConfirm}
                                disabled={busy}
                                className="focus-ring h-10 rounded-lg bg-clay px-4 text-sm font-medium text-white transition hover:brightness-110 active:scale-[0.97] disabled:opacity-60"
                            >
                                {confirmLabel}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
