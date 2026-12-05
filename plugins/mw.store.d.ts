import type { MwLibrary } from '../mw';

export type FlatRecord<T extends Record<string, unknown> = Record<string, unknown>> = T & {
    id: number | string;
};

export interface QueryOptions<T extends Record<string, unknown> = Record<string, unknown>> {
    where?: Partial<FlatRecord<T>> | ((row: FlatRecord<T>) => boolean);
    sort?: string | { field: string; dir?: 'asc' | 'desc' };
    offset?: number;
    limit?: number;
    page?: number;
    pageSize?: number;
}

export interface PageResult<T extends Record<string, unknown> = Record<string, unknown>> {
    rows: Array<FlatRecord<T>>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export interface StoreChangePayload<T extends Record<string, unknown> = Record<string, unknown>> {
    action: 'add' | 'set' | 'remove' | 'clear';
    key: string;
    row?: FlatRecord<T>;
    rows?: Array<FlatRecord<T>>;
}

export interface StoreCollection<T extends Record<string, unknown> = Record<string, unknown>> {
    readonly key: string;
    get(): Promise<Array<FlatRecord<T>>>;
    get(spec: { id: string | number }): Promise<FlatRecord<T> | null>;
    get(spec: QueryOptions<T> & ({ page: number } | { pageSize: number })): Promise<PageResult<T>>;
    get(spec: QueryOptions<T>): Promise<Array<FlatRecord<T>>>;
    add(spec: { item: T & { id?: string | number } }): Promise<FlatRecord<T>>;
    add(spec: { items: Array<T & { id?: string | number }> }): Promise<Array<FlatRecord<T>>>;
    set(spec: { id: string | number; patch: Partial<T> }): Promise<FlatRecord<T> | null>;
    set(spec: { items: Array<Partial<T> & { id: string | number }> }): Promise<Array<FlatRecord<T>>>;
    remove(spec: { id: string | number }): Promise<FlatRecord<T> | null>;
    remove(spec: { ids: Array<string | number> }): Promise<Array<FlatRecord<T>>>;
    clear(): Promise<boolean>;
    on(spec: { handler: (payload: StoreChangePayload<T>, eventName: string) => void; owner?: Node }): () => void;
}

export interface MwStoreModule {
    <T extends Record<string, unknown> = Record<string, unknown>>(spec: { key: string }): StoreCollection<T>;
    configure(spec: { prefix?: string }): void;
}

export interface StorePluginOptions {
    prefix?: string;
}

export declare function store(ctx: { mw: MwLibrary; options?: StorePluginOptions }): void;
export default store;
