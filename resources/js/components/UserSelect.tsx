import { ChevronDown } from 'lucide-react';
import { useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { cx } from '@/components/ui';

export type TeamUser = { id: number; name: string; email: string; role: string };

export function useUsers() {
    return useApi<{ data: TeamUser[] }>('/users').data?.data ?? [];
}

export function UserSelect({
    value,
    onChange,
    empty,
    invalid,
    className,
    label,
}: {
    value: string | number | null;
    onChange: (value: string) => void;
    empty: string;
    invalid?: boolean;
    className?: string;
    label?: string;
}) {
    const users = useUsers();

    return (
        <div className="relative">
            <select
                value={value === null ? '' : String(value)}
                onChange={(e) => onChange(e.target.value)}
                aria-label={label}
                className={cx(
                    'focus-ring h-11 appearance-none rounded-lg border bg-card ps-3 pe-9 text-sm transition hover:border-ink/40 focus:border-ink',
                    invalid ? 'border-clay' : 'border-line-strong',
                    className ?? 'w-full',
                )}
            >
                <option value="">{empty}</option>
                {users.map((u) => (
                    <option key={u.id} value={u.id}>
                        {u.name}
                    </option>
                ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted" />
        </div>
    );
}

export function OwnerFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const { t } = useI18n();

    return <UserSelect value={value} onChange={onChange} empty={t('common.allOwners')} label={t('common.owner')} className="h-10 w-auto" />;
}
