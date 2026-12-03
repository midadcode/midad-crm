import { DocShow } from '@/components/Docs';
import { withLayout } from '@/layouts/AppLayout';

export default function Show({ id }: { id: number }) {
    return <DocShow kind="invoices" id={id} />;
}

Show.layout = withLayout;
