import { router } from '@inertiajs/react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/Drawer';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export function BackLink({ href, label }: { href: string; label: string }) {
    return (
        <Link href={href} className="focus-ring mb-5 inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-muted transition hover:text-ink">
            <ArrowLeft size={15} className="rtl:rotate-180" />
            {label}
        </Link>
    );
}

export function RecordActions({
    onEdit,
    endpoint,
    id,
    confirmText,
    backTo,
}: {
    onEdit: () => void;
    endpoint: string;
    id: number;
    confirmText: string;
    backTo: string;
}) {
    const { t } = useI18n();
    const toast = useToast();
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);

    const remove = async () => {
        setBusy(true);
        try {
            await api('DELETE', `${endpoint}/${id}`);
            toast(t('common.deleted'));
            router.visit(backTo);
        } catch {
            toast(t('common.error'), 'bad');
            setBusy(false);
            setConfirm(false);
        }
    };

    return (
        <>
            <Button variant="soft" onClick={onEdit}>
                <Pencil size={15} />
                {t('common.edit')}
            </Button>
            <Button variant="danger" onClick={() => setConfirm(true)} aria-label={t('common.delete')}>
                <Trash2 size={15} />
            </Button>
            <ConfirmDialog open={confirm} text={confirmText} confirmLabel={t('common.delete')} busy={busy} onConfirm={remove} onCancel={() => setConfirm(false)} />
        </>
    );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
    if (children === null || children === undefined || children === '') return null;
    return (
        <div>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 text-[14.5px]">{children}</dd>
        </div>
    );
}
