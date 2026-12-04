import { Link } from '@inertiajs/react';
import { Check, FileText, Mail, Phone, Users, ListChecks, ArrowRightLeft, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { CustomInline } from '@/components/kit/customfields';
import { Badge, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import type { Activity } from '@/lib/types';

export const kindIcon: Record<Activity['kind'], LucideIcon> = {
    note: FileText,
    call: Phone,
    email: Mail,
    meeting: Users,
    task: ListChecks,
    stage_change: ArrowRightLeft,
};

export const isOverdue = (a: Activity) => !a.completed_at && !!a.due_at && new Date(a.due_at).getTime() < Date.now();

export function relatedHref(a: Activity): string | null {
    if (a.deal_id) return `/deals/${a.deal_id}`;
    if (a.contact_id) return `/contacts/${a.contact_id}`;
    if (a.company_id) return `/companies/${a.company_id}`;
    return null;
}

export function ActivityRow({
    activity,
    onToggle,
    onEdit,
    linked = true,
}: {
    activity: Activity;
    onToggle?: (a: Activity) => void;
    onEdit?: (a: Activity) => void;
    linked?: boolean;
}) {
    const { t, relative, date } = useI18n();
    const Icon = kindIcon[activity.kind] ?? FileText;
    const done = !!activity.completed_at;
    const overdue = isOverdue(activity);
    const href = linked ? relatedHref(activity) : null;

    return (
        <div className="group flex items-start gap-3 py-3.5">
            {onToggle ? (
                <button
                    onClick={() => onToggle(activity)}
                    aria-label={done ? t('activities.reopen') : t('activities.markDone')}
                    className={cx(
                        'focus-ring relative mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
                        done ? 'border-moss bg-moss text-on-accent' : 'border-control hover:border-ink',
                    )}
                >
                    {done && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }}>
                            <Check size={13} strokeWidth={3.5} />
                        </motion.span>
                    )}
                </button>
            ) : (
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center text-muted">
                    <Icon size={16} />
                </span>
            )}
            <div className="min-w-0 flex-1">
                <p className={cx('text-[14.5px] font-medium leading-snug', done && 'text-faint line-through decoration-faint/60')}>
                    {onEdit ? (
                        <button onClick={() => onEdit(activity)} className="focus-ring rounded text-start hover:underline">
                            {activity.subject}
                        </button>
                    ) : (
                        activity.subject
                    )}
                </p>
                {activity.body && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{activity.body}</p>}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                        <Icon size={12} />
                        {t(`kind.${activity.kind}`)}
                    </span>
                    {done ? (
                        <span>
                            {t('activities.completedOn')} {date(activity.completed_at)}
                        </span>
                    ) : activity.due_at ? (
                        overdue ? (
                            <Badge tone="clay">
                                {t('dash.overdue')} · {relative(activity.due_at)}
                            </Badge>
                        ) : (
                            <span>
                                {t('activities.dueOn')} {relative(activity.due_at)}
                            </span>
                        )
                    ) : null}
                    {href && (
                        <Link href={href} className="focus-ring rounded text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                            {activity.deal_id ? t('common.deal') : activity.contact_id ? t('common.contact') : t('common.company')}
                        </Link>
                    )}
                </div>
                <CustomInline endpoint="/activities" record={activity} />
            </div>
        </div>
    );
}
