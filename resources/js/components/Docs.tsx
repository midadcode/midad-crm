import { Head, Link, router, usePage } from '@inertiajs/react';
import { Ban, Check, FileCheck2, Pencil, Plus, Receipt, Send, ThumbsDown, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { DataTable, Segmented, type Column } from '@/components/DataTable';
import { ConfirmDialog, Drawer } from '@/components/Drawer';
import { DocumentBuilder } from '@/components/DocumentBuilder';
import { CustomDetails } from '@/components/kit/customfields';
import { BackLink, Field } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { Badge, Button, Card, PageHeader, Skeleton } from '@/components/ui';
import { ApiError, api, qs, useApi, type Paginator } from '@/lib/api';
import { useI18n, type TKey } from '@/lib/i18n';
import type { Invoice, Quote } from '@/lib/types';

type Kind = 'quotes' | 'invoices';
type Doc = Quote | Invoice;

const tone = { draft: 'neutral', sent: 'slate', accepted: 'moss', paid: 'moss', declined: 'clay', void: 'clay' } as const;
const statuses: Record<Kind, string[]> = {
    quotes: ['draft', 'sent', 'accepted', 'declined'],
    invoices: ['draft', 'sent', 'paid', 'void'],
};

const useRole = () => (usePage().props as { user?: { role?: string } }).user?.role;
const clientName = (d: Doc) => d.company?.name ?? (d.contact ? `${d.contact.first_name} ${d.contact.last_name}` : null);

export function StatusBadge({ status }: { status: string }) {
    const { t } = useI18n();

    return <Badge tone={tone[status as keyof typeof tone] ?? 'neutral'}>{t(`status.${status}` as TKey)}</Badge>;
}

export function DocList({ kind }: { kind: Kind }) {
    const { t, money, date } = useI18n();
    const quote = kind === 'quotes';
    const role = useRole();
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const [creating, setCreating] = useState(false);
    const { data, loading, reload } = useApi<Paginator<Doc>>(`/${kind}${qs({ status, page: page > 1 ? page : null })}`);

    const columns: Column<Doc>[] = [
        { header: t('doc.number'), cell: (d) => <span className="whitespace-nowrap font-medium tabular-nums" dir="ltr">{d.number}</span> },
        { header: t('doc.client'), cell: (d) => clientName(d) ?? <span className="text-faint">—</span> },
        {
            header: quote ? t('quotes.validUntil') : t('invoices.dueOn'),
            desktopOnly: true,
            cell: (d) => {
                const v = quote ? (d as Quote).valid_until : (d as Invoice).due_on;
                return v ? date(v) : <span className="text-faint">—</span>;
            },
        },
        { header: t('doc.total'), align: 'end', cell: (d) => <span className="font-medium tabular-nums">{money(d.total_cents, d.currency)}</span> },
        { header: t('products.status'), align: 'end', cell: (d) => <StatusBadge status={d.status} /> },
    ];

    return (
        <>
            <Head title={t(`nav.${kind}`)} />
            <PageHeader
                title={t(`${kind}.title`)}
                subtitle={t(`${kind}.subtitle`)}
                actions={
                    role !== 'viewer' && (
                        <Button onClick={() => setCreating(true)}>
                            <Plus size={16} />
                            {t(`${kind}.new`)}
                        </Button>
                    )
                }
            />
            <div className="mb-4">
                <Segmented
                    id={`${kind}-status`}
                    value={status}
                    onChange={(v) => {
                        setStatus(v);
                        setPage(1);
                    }}
                    options={[{ value: '', label: t('deals.all') }, ...statuses[kind].map((s) => ({ value: s, label: t(`status.${s}` as TKey) }))]}
                />
            </div>
            <DataTable
                columns={columns}
                page={data}
                loading={loading}
                href={(d) => `/${kind}/${d.id}`}
                onPage={setPage}
                emptyText={t('doc.empty')}
            />
            <Drawer open={creating} title={t(`${kind}.new`)} onClose={() => setCreating(false)} wide>
                {creating && (
                    <DocumentBuilder
                        kind={kind}
                        onCancel={() => setCreating(false)}
                        onDone={(saved) => {
                            setCreating(false);
                            void reload();
                            router.visit(`/${kind}/${saved.id}`);
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

export function DocShow({ kind, id }: { kind: Kind; id: number }) {
    const { t, money, date } = useI18n();
    const toast = useToast();
    const role = useRole();
    const quote = kind === 'quotes';
    const { data, reload } = useApi<{ data: Doc }>(`/${kind}/${id}`);
    const [editing, setEditing] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const d = data?.data;
    const canWrite = role !== 'viewer';

    const act = async (action: string) => {
        setBusy(action);
        try {
            const result = await api<{ data: { id: number } }>('POST', `/${kind}/${id}/${action}`);
            if (action === 'invoice') {
                toast(t('common.saved'));
                router.visit(`/invoices/${result.data.id}`);
                return;
            }
            await reload();
        } catch (error) {
            toast(error instanceof ApiError && error.status === 422 ? error.message : t('common.error'), 'bad');
        } finally {
            setBusy(null);
        }
    };

    const remove = async () => {
        setBusy('delete');
        try {
            await api('DELETE', `/${kind}/${id}`);
            toast(t('common.deleted'));
            router.visit(`/${kind}`);
        } catch {
            toast(t('common.error'), 'bad');
            setBusy(null);
            setConfirm(false);
        }
    };

    const button = (action: string, label: TKey, icon: React.ReactNode, variant: 'primary' | 'soft' | 'danger' = 'soft') => (
        <Button key={action} variant={variant} busy={busy === action} onClick={() => void act(action)}>
            {icon}
            {t(label)}
        </Button>
    );

    const actions: React.ReactNode[] = [];
    if (d && canWrite) {
        if (quote) {
            if (d.status === 'draft') actions.push(button('send', 'doc.send', <Send size={15} />, 'primary'));
            if (d.status === 'sent') {
                actions.push(button('accept', 'doc.accept', <Check size={15} />, 'primary'));
                actions.push(button('decline', 'doc.decline', <ThumbsDown size={15} />));
            }
            if (d.status === 'accepted') actions.push(button('invoice', 'doc.createInvoice', <Receipt size={15} />, 'primary'));
        } else {
            if (d.status === 'draft') actions.push(button('send', 'doc.send', <Send size={15} />, 'primary'));
            if (d.status === 'sent') {
                actions.push(button('pay', 'doc.pay', <FileCheck2 size={15} />, 'primary'));
                actions.push(button('void', 'doc.void', <Ban size={15} />));
            }
        }
    }

    const items = d?.items ?? [];

    return (
        <>
            <Head title={d ? `${t(quote ? 'doc.quote' : 'doc.invoice')} ${d.number}` : t(`nav.${kind}`)} />
            <BackLink href={`/${kind}`} label={t(`nav.${kind}`)} />
            {!d ? (
                <Skeleton className="h-64" />
            ) : (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <p className="text-[13px] font-medium uppercase tracking-wide text-muted">{t(quote ? 'doc.quote' : 'doc.invoice')}</p>
                            <h1 className="mt-1 flex flex-wrap items-center gap-3 text-[30px] font-semibold leading-none tracking-tight md:text-[36px]" dir="ltr">
                                {d.number}
                                <StatusBadge status={d.status} />
                            </h1>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {actions}
                            {canWrite && d.status === 'draft' && (
                                <>
                                    <Button variant="soft" onClick={() => setEditing(true)}>
                                        <Pencil size={15} />
                                        {t('common.edit')}
                                    </Button>
                                    <Button variant="danger" onClick={() => setConfirm(true)} aria-label={t('common.delete')}>
                                        <Trash2 size={15} />
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
                        <Card className="overflow-hidden p-0">
                            <div className="border-b border-line px-5 py-3.5 text-sm font-semibold md:px-6">{t('doc.items')}</div>
                            {items.length === 0 ? (
                                <p className="px-6 py-10 text-center text-sm text-muted">{t('doc.noItems')}</p>
                            ) : (
                                <div className="divide-y divide-line">
                                    <div className="hidden grid-cols-[1fr_70px_120px_130px] gap-3 px-6 py-2 text-xs font-medium text-muted sm:grid">
                                        <span>{t('doc.description')}</span>
                                        <span className="text-end">{t('doc.qty')}</span>
                                        <span className="text-end">{t('doc.unit')}</span>
                                        <span className="text-end">{t('doc.amount')}</span>
                                    </div>
                                    {items.map((i, n) => (
                                        <motion.div
                                            key={i.id ?? n}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: n * 0.04 }}
                                            className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-5 py-3.5 text-sm sm:grid-cols-[1fr_70px_120px_130px] md:px-6"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-medium">{i.description}</p>
                                                {i.product && <p className="text-xs text-muted" dir="ltr">{i.product.sku}</p>}
                                            </div>
                                            <p className="text-end font-medium tabular-nums sm:order-last">{money(i.quantity * i.unit_price_cents, d.currency)}</p>
                                            <p className="col-span-2 text-xs text-muted sm:hidden">
                                                {i.quantity} × {money(i.unit_price_cents, d.currency)}
                                            </p>
                                            <p className="hidden text-end tabular-nums sm:block">{i.quantity}</p>
                                            <p className="hidden text-end tabular-nums sm:block">{money(i.unit_price_cents, d.currency)}</p>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                            <div className="flex items-center justify-between bg-graphite px-5 py-4 text-cream md:px-6">
                                <span className="text-sm text-night-faint">{t('doc.total')}</span>
                                <span className="text-2xl font-semibold tabular-nums">{money(d.total_cents, d.currency)}</span>
                            </div>
                        </Card>

                        <Card className="h-fit space-y-4 p-5">
                            <Field label={t('doc.company')}>
                                {d.company ? <Link href={`/companies/${d.company.id}`} className="underline decoration-line-strong underline-offset-2 hover:decoration-ink">{d.company.name}</Link> : '—'}
                            </Field>
                            <Field label={t('doc.contact')}>
                                {d.contact ? <Link href={`/contacts/${d.contact.id}`} className="underline decoration-line-strong underline-offset-2 hover:decoration-ink">{d.contact.first_name} {d.contact.last_name}</Link> : '—'}
                            </Field>
                            <Field label={quote ? t('quotes.validUntil') : t('invoices.dueOn')}>
                                {(quote ? (d as Quote).valid_until : (d as Invoice).due_on) ? date((quote ? (d as Quote).valid_until : (d as Invoice).due_on)!) : '—'}
                            </Field>
                            {!quote && (d as Invoice).paid_at && <Field label={t('invoices.paidOn')}>{date((d as Invoice).paid_at)}</Field>}
                            {!quote && (d as Invoice).quote_id && (
                                <Field label={t('invoices.fromQuote')}>
                                    <Link href={`/quotes/${(d as Invoice).quote_id}`} className="underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                                        {t('doc.quote')} #{(d as Invoice).quote_id}
                                    </Link>
                                </Field>
                            )}
                            <Field label={t('doc.created')}>{date(d.created_at)}</Field>
                            {d.notes && <Field label={t('doc.notes')}><span className="whitespace-pre-line">{d.notes}</span></Field>}
                            <CustomDetails endpoint={`/${kind}`} record={d} />
                            {d.status !== 'draft' && <p className="text-xs text-muted">{t('doc.editLocked')}</p>}
                        </Card>
                    </div>
                </motion.div>
            )}
            <Drawer open={editing} title={t(`${kind}.edit`)} onClose={() => setEditing(false)} wide>
                {editing && d && (
                    <DocumentBuilder
                        kind={kind}
                        record={d}
                        onCancel={() => setEditing(false)}
                        onDone={() => {
                            setEditing(false);
                            void reload();
                        }}
                    />
                )}
            </Drawer>
            <ConfirmDialog open={confirm} text={t(`${kind}.confirmDelete`)} confirmLabel={t('common.delete')} busy={busy === 'delete'} onConfirm={remove} onCancel={() => setConfirm(false)} />
        </>
    );
}
