import { defineResource } from '@/components/kit';
import { Avatar } from '@/components/ui';
import type { Company } from '@/lib/types';

export const companies = defineResource<Company>({
    key: 'companies',
    filterable: true,
    endpoint: '/companies',
    title: 'companies.title',
    subtitle: 'companies.subtitle',
    navLabel: 'nav.companies',
    newLabel: 'companies.new',
    editLabel: 'companies.edit',
    searchPlaceholder: 'companies.search',
    deleteConfirm: 'companies.deleteConfirm',
    csv: 'companies',
    href: (c) => `/companies/${c.id}`,
    filters: [{ kind: 'owner', param: 'owner_id' }],
    bulk: [{ kind: 'owner', param: 'owner_id' }],
    columns: ({ t, number }) => [
        {
            header: t('companies.name'),
            sortValue: (c) => c.name,
            cell: (c) => (
                <div className="flex items-center gap-3">
                    <Avatar name={c.name} />
                    <div className="min-w-0">
                        <p className="font-medium">{c.name}</p>
                        {c.domain && <p className="mt-0.5 truncate text-xs text-muted" dir="ltr">{c.domain}</p>}
                    </div>
                </div>
            ),
        },
        { header: t('companies.industry'), desktopOnly: true, sortValue: (c) => c.industry, cell: (c) => c.industry ?? <span className="text-faint">—</span> },
        { header: t('companies.city'), desktopOnly: true, sortValue: (c) => c.city, cell: (c) => c.city ?? <span className="text-faint">—</span> },
        { header: t('companies.employees'), align: 'end', sortValue: (c) => c.employees, cell: (c) => (c.employees ? <span className="tabular-nums">{number(c.employees)}</span> : <span className="text-faint">—</span>) },
    ],
    fields: () => [
        { name: 'name', label: 'companies.name', type: 'text', required: true },
        { name: 'domain', label: 'companies.domain', type: 'text', half: true, dir: 'ltr' },
        { name: 'industry', label: 'companies.industry', type: 'text', half: true },
        { name: 'employees', label: 'companies.employees', type: 'number', half: true },
        { name: 'phone', label: 'companies.phone', type: 'tel', half: true, dir: 'ltr' },
        { name: 'city', label: 'companies.city', type: 'text', half: true },
        { name: 'country', label: 'companies.country', type: 'text', half: true },
        { name: 'owner_id', label: 'common.owner', type: 'user' },
        { name: 'notes', label: 'common.notes', type: 'textarea' },
    ],
});
