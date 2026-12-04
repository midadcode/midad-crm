import { Link } from '@inertiajs/react';
import { useI18n, type TKey } from '@/lib/i18n';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const known = [403, 404, 500];

export default function Error({ error }: Props) {
    const { t } = useI18n();
    const message = known.includes(error.status) ? t(`error.${error.status}` as TKey) : error.message;

    return (
        <>
            <div className="flex min-h-screen items-center justify-center bg-paper px-6 text-ink">
                <main className="flex items-center gap-4 text-muted">
                    <span className="border-e border-line pe-4 text-lg font-medium text-ink">
                        {error.status}
                    </span>
                    <p className="text-sm">{message}</p>
                    <Link href="/" className="focus-ring ms-2 rounded-md px-1 text-sm font-medium text-ink underline underline-offset-4">
                        {t('error.home')}
                    </Link>
                </main>
            </div>
        </>
    );
}
