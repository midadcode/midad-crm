export type Owner = { id: number; name: string } | null;

export type Company = {
    owner_id?: number | null;
    owner?: Owner;
    id: number;
    name: string;
    domain: string | null;
    industry: string | null;
    employees: number | null;
    phone: string | null;
    city: string | null;
    country: string | null;
    notes: string | null;
    created_at: string;
    contacts?: Contact[];
    deals?: Deal[];
};

export type Contact = {
    owner_id?: number | null;
    owner?: Owner;
    id: number;
    company_id: number | null;
    first_name: string;
    last_name: string;
    email: string;
    phone: string | null;
    job_title: string | null;
    lead_source: string | null;
    status: 'lead' | 'prospect' | 'customer' | 'churned';
    notes: string | null;
    created_at: string;
    company?: Company | null;
};

export type Stage = {
    id: number;
    name: string;
    position: number;
    probability: number;
    kind: 'open' | 'won' | 'lost';
};

export type Deal = {
    id: number;
    title: string;
    company_id: number | null;
    contact_id: number | null;
    pipeline_stage_id: number;
    amount_cents: number;
    currency: string;
    expected_close_on: string | null;
    closed_at: string | null;
    notes: string | null;
    created_at: string;
    company?: Company | null;
    contact?: Contact | null;
    stage?: Stage | null;
    activities?: Activity[];
};

export type Activity = {
    assigned_to_id?: number | null;
    assigned_to?: Owner;
    id: number;
    kind: 'note' | 'call' | 'email' | 'meeting' | 'task' | 'stage_change';
    subject: string;
    body: string | null;
    contact_id: number | null;
    company_id: number | null;
    deal_id: number | null;
    due_at: string | null;
    completed_at: string | null;
    created_at: string;
};

export type Summary = {
    contacts: number;
    companies: number;
    open_deals: number;
    open_value_cents: number;
    weighted_value_cents: number;
    won_deals: number;
    won_value_cents: number;
    lost_deals: number;
    win_rate_percent: number;
    overdue_activities: number;
};

export type Column = Stage & { deals_count: number; total_cents: number; deals: Deal[] };

export const fullName = (c: Pick<Contact, 'first_name' | 'last_name'>) => `${c.first_name} ${c.last_name}`.trim();

export type Task = Activity & { overdue: boolean };
