import { useCallback, useEffect, useRef, useState } from 'react';

export type Paginator<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    per_page?: number;
};

export class ApiError extends Error {
    status: number;
    errors: Record<string, string[]>;

    constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

function csrf(): string {
    return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`/app-api${path}`, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrf(),
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (response.status === 401 || response.status === 419) {
        window.location.assign('/login');
        throw new ApiError(response.status, 'Signed out');
    }
    if (response.status === 204) return undefined as T;

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new ApiError(response.status, payload.message ?? 'Request failed', payload.errors ?? {});
    }

    return payload as T;
}

export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value === '' || value === null || value === undefined || value === false) continue;
        search.set(key, String(value));
    }
    const text = search.toString();

    return text ? `?${text}` : '';
}

type State<T> = { data: T | null; loading: boolean; error: string | null };

/** Loads a path and reloads it when the path changes. Keeps the previous data on screen while reloading. */
export function useApi<T>(path: string | null) {
    const [state, setState] = useState<State<T>>({ data: null, loading: path !== null, error: null });
    const counter = useRef(0);

    const load = useCallback(
        async (silent = false) => {
            if (path === null) return;
            const run = ++counter.current;
            if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
            try {
                const data = await api<T>('GET', path);
                if (run === counter.current) setState({ data, loading: false, error: null });
            } catch (error) {
                if (run === counter.current) {
                    setState((s) => ({ ...s, loading: false, error: (error as Error).message }));
                }
            }
        },
        [path],
    );

    useEffect(() => {
        void load();
    }, [load]);

    const mutate = useCallback((updater: (data: T) => T) => {
        setState((s) => (s.data ? { ...s, data: updater(s.data) } : s));
    }, []);

    return { ...state, reload: () => load(true), mutate };
}

export function useDebounced<T>(value: T, delay = 250): T {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(id);
    }, [value, delay]);

    return debounced;
}
