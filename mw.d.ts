export type ClassInput =
    | string
    | false
    | null
    | undefined
    | ClassInput[]
    | Record<string, unknown>;

export type EventHandlerSpec =
    | EventListener
    | { handler: EventListener; options?: boolean | AddEventListenerOptions };

export type DelegateListener = (event: Event, matchedTarget: Element) => void;

export type DelegateHandlerSpec =
    | DelegateListener
    | { handler: DelegateListener; options?: boolean | AddEventListenerOptions };

export type ElementChild =
    | Node
    | string
    | number
    | boolean
    | null
    | undefined
    | ElementChild[];

export interface ElementProps {
    class?: ClassInput;
    className?: ClassInput;
    classToggle?: Record<string, unknown>;
    style?: Record<string, string | number | null | undefined | false>;
    text?: string | number | boolean | null;
    value?: string | number | null;
    children?: ElementChild[];
    delegate?: Record<string, DelegateHandlerSpec | null | false | undefined>;
    ref?: (el: HTMLElement | SVGElement) => void;
    checked?: boolean;
    selected?: boolean;
    multiple?: boolean;
    indeterminate?: boolean;
    [key: `on${Capitalize<string>}`]: EventHandlerSpec | null | false | undefined;
    [attr: string]: unknown;
}

export interface MwElementModule {
    h<K extends keyof HTMLElementTagNameMap>(tag: K, props: ElementProps, ...children: ElementChild[]): HTMLElementTagNameMap[K];
    h<K extends keyof HTMLElementTagNameMap>(tag: K, ...children: ElementChild[]): HTMLElementTagNameMap[K];
    h<K extends keyof SVGElementTagNameMap>(tag: K, props: ElementProps, ...children: ElementChild[]): SVGElementTagNameMap[K];
    h<K extends keyof SVGElementTagNameMap>(tag: K, ...children: ElementChild[]): SVGElementTagNameMap[K];
    h(tag: string, props: ElementProps, ...children: ElementChild[]): HTMLElement | SVGElement;
    h(tag: string, ...children: ElementChild[]): HTMLElement | SVGElement;

    svg<K extends keyof SVGElementTagNameMap>(tag: K, props: ElementProps, ...children: ElementChild[]): SVGElementTagNameMap[K];
    svg<K extends keyof SVGElementTagNameMap>(tag: K, ...children: ElementChild[]): SVGElementTagNameMap[K];
    svg(tag: string, props: ElementProps, ...children: ElementChild[]): SVGElement;
    svg(tag: string, ...children: ElementChild[]): SVGElement;
}

export type ComponentFn<Item = unknown> = (item: Item, index: number) => HTMLElement | SVGElement;

export interface ComponentDef<Item = unknown> {
    create: ComponentFn<Item>;
    update?: (el: HTMLElement | SVGElement, item: Item, index: number) => void;
}

export interface RenderListOptions<Item = unknown> {
    key?: string | ((item: Item, index: number) => string | number);
    update?: (el: HTMLElement | SVGElement, item: Item, index: number) => void;
    empty?: ElementChild | (() => ElementChild);
}

export interface MwComponentModule {
    render<Item = unknown>(
        parent: Node,
        items: Item[],
        component: ComponentFn<Item> | ComponentDef<Item>,
        opt?: RenderListOptions<Item>
    ): Array<HTMLElement | SVGElement>;
    render<T extends HTMLElement | SVGElement>(el: T, props: ElementProps): T;
    render<T extends Node>(parent: T, content?: ElementChild): T;
    clear(parent: Node | null | undefined): void;
    destroy(el: Node | null | undefined): void;
}

export interface MwEventModule {
    on<T = unknown>(name: string, handler: (payload: T, eventName: string) => void, owner?: Node): () => void;
    off<T = unknown>(name: string, handler?: (payload: T, eventName: string) => void): void;
    emit<T = unknown>(name: string, payload?: T): void;
}

export interface StateBox<T> {
    get(): T;
    set(next: T | ((current: T) => T)): T;
    on(fn: (value: T, prevValue: T) => void, owner?: Node): () => void;
    bind<E extends Node>(el: E, fn: (value: T, el: E, prevValue: T | undefined) => void): () => void;
}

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

export interface DataChangePayload<T extends Record<string, unknown> = Record<string, unknown>> {
    action: 'add' | 'set' | 'remove' | 'clear';
    key: string;
    row?: FlatRecord<T>;
    rows?: Array<FlatRecord<T>>;
}

export interface DataCollection<T extends Record<string, unknown> = Record<string, unknown>> {
    readonly key: string;
    get(): Promise<Array<FlatRecord<T>>>;
    get(id: string | number): Promise<FlatRecord<T> | null>;
    get(query: QueryOptions<T> & ({ page: number } | { pageSize: number })): Promise<PageResult<T>>;
    get(query: QueryOptions<T>): Promise<Array<FlatRecord<T>>>;
    add(item: T & { id?: string | number }): Promise<FlatRecord<T>>;
    add(items: Array<T & { id?: string | number }>): Promise<Array<FlatRecord<T>>>;
    set(id: string | number, patch: Partial<T>): Promise<FlatRecord<T> | null>;
    set(items: Array<Partial<T> & { id: string | number }>): Promise<Array<FlatRecord<T>>>;
    remove(id: string | number): Promise<FlatRecord<T> | null>;
    remove(ids: Array<string | number>): Promise<Array<FlatRecord<T>>>;
    clear(): Promise<boolean>;
    on(fn: (payload: DataChangePayload<T>, eventName: string) => void, owner?: Node): () => void;
}

export interface MwFormModule {
    get<T = Record<string, unknown>>(root: HTMLElement, opt?: { coerce?: boolean }): T;
    set<T = Record<string, unknown>>(root: HTMLElement, values: T): HTMLElement;
    reset(root: HTMLElement): HTMLElement;
}

export interface MwDataModule {
    <T extends Record<string, unknown> = Record<string, unknown>>(key: string): DataCollection<T>;
    configure(opt: { prefix?: string }): void;
    form: MwFormModule;
}

export interface MwLibrary {
    version: string;
    element: MwElementModule;
    component: MwComponentModule;
    event: MwEventModule;
    state<T>(initialValue: T): StateBox<T>;
    data: MwDataModule;
    createInstance(): MwLibrary;
}

export declare const version: string;
export declare const element: MwElementModule;
export declare const h: MwElementModule['h'];
export declare const svg: MwElementModule['svg'];
export declare const component: MwComponentModule;
export declare const event: MwEventModule;
export declare const state: <T>(initialValue: T) => StateBox<T>;
export declare const data: MwDataModule;
export declare const createInstance: () => MwLibrary;
declare const mw: MwLibrary;
export default mw;
export as namespace mw;
