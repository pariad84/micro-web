import type { MwLibrary } from '../mw';

export type SortDirection = 'asc' | 'desc';

export interface GridColumn<T extends Record<string, unknown> = Record<string, unknown>> {
    key: string;
    label?: string;
    sortable?: boolean;
    align?: 'left' | 'center' | 'right';
    width?: string;
    searchable?: boolean;
    render?: (ctx: { value: unknown; row: T; index: number }) => Node | Node[] | string | number | null | false | void;
}

export interface GridSort {
    key: string;
    dir?: SortDirection;
}

export interface GridOptions<T extends Record<string, unknown> = Record<string, unknown>> {
    target?: Node;
    columns: Array<GridColumn<T>>;
    rows?: T[];
    key?: string | ((row: T, index: number) => string | number);
    pageSize?: number;
    page?: number;
    sort?: GridSort | null;
    search?: string;
    filter?: ((row: T) => boolean) | null;
    selectable?: boolean;
    empty?: string | Node | (() => Node | string);
    onRowClick?: (ctx: { row: T; index: number; event: Event }) => void;
    onSelect?: (ctx: { rows: T[]; keys: string[] }) => void;
    onSort?: (ctx: { key: string | null; dir: SortDirection | null }) => void;
    onPage?: (ctx: { page: number; pageSize: number; total: number; totalPages: number }) => void;
}

export interface GridState {
    total: number;
    filtered: number;
    page: number;
    pageSize: number;
    totalPages: number;
    sort: { key: string; dir: SortDirection } | null;
    search: string;
    selectedKeys: string[];
}

export interface GridHandle<T extends Record<string, unknown> = Record<string, unknown>> {
    el: HTMLElement;
    setRows(spec: { rows: T[] }): void;
    setSearch(spec: { query: string }): void;
    setFilter(spec: { fn: ((row: T) => boolean) | null }): void;
    setSort(spec: { key: string | null; dir?: SortDirection }): void;
    setPage(spec: { page: number }): void;
    getSelected(): T[];
    setSelected(spec: { keys: Array<string | number> }): void;
    clearSelection(): void;
    getState(): GridState;
    toCsv(spec?: { delimiter?: string; selectedOnly?: boolean }): string;
    destroy(): void;
}

export interface GridPluginOptions {
    injectStyles?: boolean;
}

export interface MwGridModule {
    <T extends Record<string, unknown> = Record<string, unknown>>(spec: GridOptions<T>): GridHandle<T>;
    configure(spec: GridPluginOptions): void;
}

export declare function grid(ctx: { mw: MwLibrary; options?: GridPluginOptions }): void;
export default grid;
