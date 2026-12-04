import { defineResource } from '@/components/kit';
import { DealForm } from '@/components/forms';
import { Badge, stageTone } from '@/components/ui';
import type { Deal } from '@/lib/types';

export const deals = defineResource<Deal>({
    key: 'deals',
    filterable: true,
    endpoint: '/deals',
    title: 'deals.title',
    subtitle: 'deals.subtitle',
    navLabel: 'nav.deals',
    newLabel: 'deals.new',
    editLabel: 'deals.edit',
    searchPlaceholder: 'deals.search',
    deleteConfirm: 'deals.deleteConfirm',
    href: (d) => `/deals/${d.id}`,
    form: DealForm,
    filters: [
        {
            kind: 'segmented',
            param: 'status',
            options: [
                { value: '', label: 'deals.all' },
                { value: 'open', label: 'deals.open' },
                { value: 'won', label: 'deals.won' },
                { value: 'lost', label: 'deals.lost' },
            ],
        },
    ],
    columns: ({ t, money, stage, date }) => [
        {
            header: t('deals.title.field'),
            sortValue: (d) => d.title,
            cell: (d) => (
                <div>
                    <p className="font-medium">{d.title}</p>
                    <p className="mt-0.5 text-xs text-muted md:hidden">{d.company?.name ?? '—'}</p>
                </div>
            ),
        },
        { header: t('deals.company'), desktopOnly: true, sortValue: (d) => d.company?.name ?? null, cell: (d) => d.company?.name ?? <span className="text-faint">—</span> },
        { header: t('deals.stage'), cell: (d) => d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge> },
        { header: t('deals.expectedClose'), desktopOnly: true, sortValue: (d) => d.expected_close_on ?? null, cell: (d) => (d.expected_close_on ? date(d.expected_close_on) : <span className="text-faint">—</span>) },
        { header: t('deals.amount'), align: 'end', sortValue: (d) => d.amount_cents, cell: (d) => <span className="font-medium tabular-nums">{money(d.amount_cents, d.currency)}</span> },
    ],
});
