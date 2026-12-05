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
    classToggle?: Record<string, unknown>;
    style?: Record<string, string | number | null | undefined | false>;
    text?: string | number | boolean | null;
    value?: string | number | null;
    children?: ElementChild;
    delegate?: Record<string, DelegateHandlerSpec | null | false | undefined>;
    ref?: (el: HTMLElement | SVGElement) => void;
    checked?: boolean;
    selected?: boolean;
    multiple?: boolean;
    indeterminate?: boolean;
    [key: `on${Capitalize<string>}`]: EventHandlerSpec | null | false | undefined;
    [attr: string]: unknown;
}

export type ElementSpec<Tag extends string = string> = ElementProps & {
    tag: Tag;
};

export interface MwElementModule {
    h<K extends keyof HTMLElementTagNameMap>(spec: ElementSpec<K>): HTMLElementTagNameMap[K];
    h<K extends keyof SVGElementTagNameMap>(spec: ElementSpec<K>): SVGElementTagNameMap[K];
    h(spec: ElementSpec): HTMLElement | SVGElement;

    svg<K extends keyof SVGElementTagNameMap>(spec: ElementSpec<K>): SVGElementTagNameMap[K];
    svg(spec: ElementSpec): SVGElement;
}

export interface RenderListSpec<Item = unknown> {
    target: Node | null | undefined;
    items: Item[];
    create: (item: Item, index: number) => HTMLElement | SVGElement;
    update?: (el: HTMLElement | SVGElement, item: Item, index: number) => void;
    key?: string | ((item: Item, index: number) => string | number);
    empty?: ElementChild | (() => ElementChild);
}

export interface RenderPropsSpec<T extends HTMLElement | SVGElement = HTMLElement | SVGElement> {
    target: T;
    props: ElementProps;
}

export interface RenderContentSpec<T extends Node = Node> {
    target: T;
    content?: ElementChild;
}

export interface TargetSpec {
    target: Node | null | undefined;
}

export interface MwComponentModule {
    render<Item = unknown>(spec: RenderListSpec<Item>): Array<HTMLElement | SVGElement>;
    render<T extends HTMLElement | SVGElement>(spec: RenderPropsSpec<T>): T;
    render<T extends Node>(spec: RenderContentSpec<T>): T;
    clear(spec: TargetSpec): void;
    destroy(spec: TargetSpec): void;
}

export interface EventOnSpec<T = unknown> {
    name: string;
    handler: (payload: T, eventName: string) => void;
    owner?: Node;
}

export interface EventOffSpec<T = unknown> {
    name: string;
    handler?: (payload: T, eventName: string) => void;
}

export interface EventEmitSpec<T = unknown> {
    name: string;
    payload?: T;
}

export interface MwEventModule {
    on<T = unknown>(spec: EventOnSpec<T>): () => void;
    off<T = unknown>(spec: EventOffSpec<T>): void;
    emit<T = unknown>(spec: EventEmitSpec<T>): void;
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
    on(spec: { handler: (payload: DataChangePayload<T>, eventName: string) => void; owner?: Node }): () => void;
}

export interface MwFormModule {
    get<T = Record<string, unknown>>(spec: { target: HTMLElement; coerce?: boolean }): T;
    set<T = Record<string, unknown>>(spec: { target: HTMLElement; values: T }): HTMLElement;
    reset(spec: { target: HTMLElement }): HTMLElement;
}

export interface MwDataModule {
    <T extends Record<string, unknown> = Record<string, unknown>>(spec: { key: string }): DataCollection<T>;
    configure(spec: { prefix?: string }): void;
    form: MwFormModule;
}

export interface MwLibrary {
    version: string;
    element: MwElementModule;
    component: MwComponentModule;
    event: MwEventModule;
    data: MwDataModule;
    createInstance(): MwLibrary;
}

export declare const version: string;
export declare const element: MwElementModule;
export declare const h: MwElementModule['h'];
export declare const svg: MwElementModule['svg'];
export declare const component: MwComponentModule;
export declare const event: MwEventModule;
export declare const data: MwDataModule;
export declare const createInstance: () => MwLibrary;
declare const mw: MwLibrary;
export default mw;
export as namespace mw;
