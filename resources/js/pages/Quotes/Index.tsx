import { DocList } from '@/components/Docs';
import { withLayout } from '@/layouts/AppLayout';

export default function Index() {
    return <DocList kind="quotes" />;
}

Index.layout = withLayout;
