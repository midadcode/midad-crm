import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Confirm, useDialog } from '@/components/kit/overlays';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function Drawer({
    open,
    title,
    onClose,
    children,
    wide,
    footer,
    side = 'end',
}: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
    wide?: boolean;
    footer?: ReactNode;
    /** `end` is the reading-end edge (right in English, left in Arabic), `start` the opposite one, `bottom` a sheet. */
    side?: 'end' | 'start' | 'bottom';
}) {
    const { dir, t } = useI18n();

    const ref = useDialog(open, onClose);

    const rtl = dir === 'rtl';
    const hidden = side === 'bottom' ? { y: '100%', opacity: 0.6 } : { x: (side === 'end') === rtl ? '-100%' : '100%', opacity: 0.6 };
    const shown = { x: 0, y: 0, opacity: 1 };
    const place =
        side === 'bottom'
            ? 'inset-x-0 bottom-0 max-h-[85vh] max-w-none rounded-t-3xl'
            : `inset-y-0 ${side === 'end' ? 'end-0' : 'start-0'} ${wide ? 'max-w-[620px]' : 'max-w-[460px]'} max-md:inset-x-0 max-md:top-10 max-md:max-w-none max-md:rounded-t-3xl`;

    // Portaled so a transformed or blurred ancestor (sidebar, top bar) cannot trap the fixed layer or recolour it.
    return createPortal(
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
                        ref={ref}
                        tabIndex={-1}
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        className={`absolute flex w-full flex-col bg-paper shadow-[0_0_60px_-10px_rgb(0_0_0/0.35)] outline-none ${place}`}
                        initial={hidden}
                        animate={shown}
                        exit={hidden}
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
                        {footer && <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</footer>}
                    </motion.aside>
                </div>
            )}
        </AnimatePresence>,
        document.body,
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
    return <Confirm open={open} text={text} confirmLabel={confirmLabel} busy={busy} onConfirm={onConfirm} onCancel={onCancel} />;
}
