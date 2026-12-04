import { defineResource } from '@/components/kit';
import { DocumentBuilder } from '@/components/DocumentBuilder';
import { StatusBadge } from '@/components/Docs';
import type { Invoice, Quote } from '@/lib/types';

type Doc = Quote | Invoice;
const clientName = (d: Doc) => d.company?.name ?? (d.contact ? `${d.contact.first_name} ${d.contact.last_name}` : null);

const make = (kind: 'quotes' | 'invoices', statuses: string[]) =>
    defineResource<Doc>({
        key: kind,
        filterable: true,
        endpoint: `/${kind}`,
        title: `${kind}.title`,
        subtitle: `${kind}.subtitle`,
        navLabel: `nav.${kind}`,
        newLabel: `${kind}.new`,
        editLabel: `${kind}.edit`,
        deleteConfirm: `${kind}.confirmDelete`,
        emptyText: 'doc.empty',
        href: (d) => `/${kind}/${d.id}`,
        editable: false,
        wideForm: true,
        form: ({ record, onDone, onCancel }) => <DocumentBuilder kind={kind} record={(record as Doc | null) ?? null} onDone={onDone as never} onCancel={onCancel} />,
        filters: [
            {
                kind: 'segmented',
                param: 'status',
                options: [{ value: '', label: 'deals.all' }, ...statuses.map((s) => ({ value: s, label: `status.${s}` as never }))],
            },
        ],
        columns: ({ t, money, date }) => [
            { header: t('doc.number'), sortValue: (d) => d.number, cell: (d) => <span className="whitespace-nowrap font-medium tabular-nums" dir="ltr">{d.number}</span> },
            { header: t('doc.client'), sortValue: (d) => clientName(d), cell: (d) => clientName(d) ?? <span className="text-faint">—</span> },
            {
                header: kind === 'quotes' ? t('quotes.validUntil') : t('invoices.dueOn'),
                desktopOnly: true,
                cell: (d) => {
                    const v = kind === 'quotes' ? (d as Quote).valid_until : (d as Invoice).due_on;
                    return v ? date(v) : <span className="text-faint">—</span>;
                },
            },
            { header: t('doc.total'), align: 'end', sortValue: (d) => d.total_cents, cell: (d) => <span className="font-medium tabular-nums">{money(d.total_cents, d.currency)}</span> },
            { header: t('products.status'), align: 'end', cell: (d) => <StatusBadge status={d.status} /> },
        ],
    });

export const quotes = make('quotes', ['draft', 'sent', 'accepted', 'declined']);
export const invoices = make('invoices', ['draft', 'sent', 'paid', 'void']);
