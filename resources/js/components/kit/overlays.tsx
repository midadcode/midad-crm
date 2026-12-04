import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { IconButton } from './primitives';

const focusable = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Moves focus into the dialog, keeps Tab inside it, closes on Escape, restores focus on close. */
export function useDialog(open: boolean, onClose: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    close.current = onClose;

    useEffect(() => {
        if (!open) return;
        const previous = document.activeElement as HTMLElement | null;
        const frame = requestAnimationFrame(() => {
            const el = ref.current;
            (el?.querySelector<HTMLElement>('[data-autofocus]') ?? el?.querySelector<HTMLElement>(focusable) ?? el)?.focus();
        });
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                close.current();
            }
            if (e.key !== 'Tab' || !ref.current) return;
            const nodes = [...ref.current.querySelectorAll<HTMLElement>(focusable)].filter((n) => n.offsetParent !== null);
            if (nodes.length === 0) return;
            const first = nodes[0];
            const last = nodes[nodes.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey, true);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener('keydown', onKey, true);
            document.body.style.overflow = overflow;
            previous?.focus?.();
        };
    }, [open]);

    return ref;
}

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };

export function Modal({
    open,
    title,
    description,
    onClose,
    children,
    footer,
    size = 'md',
}: {
    open: boolean;
    title: string;
    description?: string;
    onClose: () => void;
    children?: ReactNode;
    footer?: ReactNode;
    size?: keyof typeof sizes;
}) {
    const { t } = useI18n();
    const ref = useDialog(open, onClose);
    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[75] grid place-items-end p-0 sm:place-items-center sm:p-5">
                    <motion.div
                        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                    />
                    <motion.div
                        ref={ref}
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        tabIndex={-1}
                        className={cx('relative flex max-h-[88vh] w-full flex-col rounded-t-3xl bg-card shadow-2xl outline-none sm:rounded-2xl', sizes[size])}
                        initial={{ opacity: 0, y: 24, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    >
                        <header className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
                            <div>
                                <h2 className="text-lg font-semibold">{title}</h2>
                                {description && <p className="mt-1 text-sm text-muted">{description}</p>}
                            </div>
                            <IconButton label={t('common.close')} onClick={onClose} className="-me-2 -mt-1">
                                <X size={18} />
                            </IconButton>
                        </header>
                        {children && <div className="scroll-thin overflow-y-auto px-6 py-3 text-sm">{children}</div>}
                        {footer && <footer className="flex justify-end gap-2 px-6 pb-5 pt-4">{footer}</footer>}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

export function Confirm({
    open,
    title,
    text,
    confirmLabel,
    tone = 'danger',
    busy,
    onConfirm,
    onCancel,
}: {
    open: boolean;
    title?: string;
    text: string;
    confirmLabel?: string;
    tone?: 'danger' | 'neutral';
    busy?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const { t } = useI18n();
    return (
        <Modal
            open={open}
            size="sm"
            title={title ?? t('modal.confirm')}
            onClose={onCancel}
            footer={
                <>
                    <Button variant="ghost" onClick={onCancel}>
                        {t('common.cancel')}
                    </Button>
                    <Button
                        data-autofocus
                        busy={busy}
                        onClick={onConfirm}
                        className={tone === 'danger' ? '!bg-clay !text-on-accent hover:brightness-110' : undefined}
                    >
                        {confirmLabel ?? t('modal.confirm')}
                    </Button>
                </>
            }
        >
            <p className="leading-relaxed text-muted">{text}</p>
        </Modal>
    );
}
