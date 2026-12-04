import { EyeOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/kit/overlays';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { defLabel, type FieldDef } from '@/lib/customFields';
import { useI18n } from '@/lib/i18n';

/** Records still holding a value, read from the API's refusal ("12 records still have a value..."), or null when it gives no count. */
const countIn = (message: string) => {
    const found = /^(\d+)\s/.exec(message);

    return found ? Number(found[1]) : null;
};

/**
 * Takes a field out of use. Deactivating hides it and keeps every value; deleting is permanent and, when
 * records hold a value, asks again with the number of values that would go.
 */
export function FieldRemoval({ def, onClose, onDone }: { def: FieldDef | null; onClose: () => void; onDone: () => void }) {
    const { t, lang, number } = useI18n();
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    const [held, setHeld] = useState<number | 'some' | null>(null);

    const close = () => {
        setHeld(null);
        onClose();
    };

    const run = async (purge: boolean, force = false) => {
        if (!def) return;
        setBusy(true);
        try {
            await api('DELETE', `/field-definitions/${def.id}${purge ? `?purge=1${force ? '&force=1' : ''}` : ''}`);
            toast(t(purge ? 'fields.deleted' : 'fields.deactivated'));
            setHeld(null);
            onDone();
        } catch (error) {
            const refusal = error instanceof ApiError && error.status === 422 ? error.errors.purge?.[0] : undefined;
            if (refusal) setHeld(countIn(refusal) ?? 'some');
            else toast(t('common.error'), 'bad');
        } finally {
            setBusy(false);
        }
    };

    const name = def ? defLabel(def, lang) : '';

    return (
        <Modal open={def !== null} onClose={close} title={t('fields.remove.title').replace('{name}', name)}>
            {held === null ? (
                <div className="grid gap-3">
                    {def?.active && (
                        <Choice icon={<EyeOff size={18} />} title={t('fields.deactivate')} badge={t('fields.recommended')} text={t('fields.deactivateHint')}>
                            <Button variant="soft" busy={busy} onClick={() => void run(false)}>
                                {t('fields.deactivate')}
                            </Button>
                        </Choice>
                    )}
                    <Choice icon={<Trash2 size={18} />} title={t('fields.delete')} text={t('fields.deleteHint')} danger>
                        <Button variant="danger" busy={busy} onClick={() => void run(true)}>
                            {t('fields.delete')}
                        </Button>
                    </Choice>
                </div>
            ) : (
                <div className="grid gap-4">
                    <p className="text-sm leading-relaxed">{held === 'some' ? t('fields.deleteSome') : t('fields.deleteCount').replace('{n}', number(held))}</p>
                    <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={close}>
                            {t('common.cancel')}
                        </Button>
                        <Button variant="danger" busy={busy} onClick={() => void run(true, true)}>
                            {t('fields.deleteConfirm')}
                        </Button>
                    </div>
                </div>
            )}
        </Modal>
    );
}

function Choice({ icon, title, badge, text, danger, children }: { icon: React.ReactNode; title: string; badge?: string; text: string; danger?: boolean; children: React.ReactNode }) {
    return (
        <div className="flex items-start gap-3 rounded-xl border border-line p-4">
            <span className={danger ? 'mt-0.5 text-clay' : 'mt-0.5 text-muted'}>{icon}</span>
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {title}
                    {badge && <span className="rounded-full bg-moss/10 px-2 py-0.5 text-xs font-medium text-moss">{badge}</span>}
                </p>
                <p className="mb-3 mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
                {children}
            </div>
        </div>
    );
}
