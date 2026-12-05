export type EventHandlerSpec =
    | EventListener
    | {
        handler: EventListener;
        options?: boolean | AddEventListenerOptions;
    };

export type ElementChild =
    | Node
    | ElementOptions
    | string
    | number
    | boolean
    | null
    | undefined
    | ElementChild[];

export type ClassNameInput =
    | string
    | false
    | null
    | undefined
    | ClassNameInput[]
    | Record<string, unknown>;

export interface ElementOptions {
    tagName?: string;
    namespace?: string;
    className?: ClassNameInput;
    attrs?: Record<string, string | number | boolean | null | undefined>;
    style?: Record<string, string | number | null | undefined | false>;
    props?: Record<string, unknown>;
    text?: string | number | boolean | null;
    value?: string | number | null;
    event?: Record<string, EventHandlerSpec>;
    children?: ElementChild[];
    ref?: (el: HTMLElement | SVGElement) => void;
    parent?: Node | null;
    // Common attribute & property shorthands
    id?: string | null;
    name?: string | null;
    type?: string | null;
    placeholder?: string | null;
    href?: string | null;
    src?: string | null;
    action?: string | null;
    formaction?: string | null;
    target?: string | null;
    rel?: string | null;
    title?: string | null;
    alt?: string | null;
    role?: string | null;
    for?: string | null;
    disabled?: boolean | null;
    required?: boolean | null;
    readonly?: boolean | null;
    hidden?: boolean | null;
    min?: string | number | null;
    max?: string | number | null;
    step?: string | number | null;
    rows?: string | number | null;
    cols?: string | number | null;
    autocomplete?: string | null;
    checked?: boolean;
    selected?: boolean;
    multiple?: boolean;
    // Shorthand event handlers (e.g. onClick, onInput, onChange, onSubmit)
    [key: `on${Capitalize<string>}`]: EventHandlerSpec | undefined;
}

export interface EventSubscribeOptions<T = unknown> {
    name: string;
    handler: (payload: T, eventName: string) => void;
    owner?: Node;
}

export interface EventUnsubscribeOptions<T = unknown> {
    name: string;
    handler?: (payload: T, eventName: string) => void;
}

export interface QueryOptions<T = unknown> {
    where?: Record<string, unknown> | ((row: DataRow<T>) => boolean);
    sort?: string | { field: string; dir?: 'asc' | 'desc' };
    offset?: number;
    limit?: number;
}

export interface DataRow<T = unknown> {
    id: number | string;
    data: T;
}

export interface DataOptions<T = unknown> {
    key: string;
    id?: string | number;
    data?: T;
    replace?: boolean;
    silent?: boolean;
    query?: QueryOptions<T>;
}

export interface DataConfig {
    storagePrefix?: string;
}

export interface DataAdapter {
    select?: (opt: DataOptions) => Promise<unknown> | unknown;
    count?: (opt: DataOptions) => Promise<number> | number;
    insert?: (opt: DataOptions) => Promise<unknown> | unknown;
    update?: (opt: DataOptions) => Promise<unknown> | unknown;
    delete?: (opt: DataOptions) => Promise<unknown> | unknown;
    clear?: (opt: DataOptions) => Promise<unknown> | unknown;
}

export interface DataActionContext<T = unknown> {
    action: 'select' | 'count' | 'insert' | 'update' | 'delete' | 'clear';
    key: string;
    opt: DataOptions<T>;
}

export type DataInterceptor = (
    ctx: DataActionContext,
    next: () => Promise<unknown>
) => Promise<unknown> | unknown;

export interface DataBinder<T = Record<string, unknown>> {
    get?: (root: HTMLElement, opt?: Record<string, unknown>) => T;
    set?: (root: HTMLElement, values: T, opt?: Record<string, unknown>) => HTMLElement;
    reset?: (root: HTMLElement, opt?: Record<string, unknown>) => HTMLElement;
}

export type ComponentFactory<P extends Record<string, unknown> = Record<string, unknown>> = (
    opt: P & { name: string; parent: null }
) => HTMLElement | SVGElement;

export interface MwElementModule {
    create(opt?: ElementOptions): HTMLElement | SVGElement;
    h(tagName: string, ...children: ElementChild[]): HTMLElement | SVGElement;
    h(tagName: string, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): HTMLElement | SVGElement;
    patch<T extends HTMLElement | SVGElement>(el: T, opt?: ElementOptions | null): T;
}

export interface MwEventModule {
    debug: boolean;
    on<T = unknown>(opt: EventSubscribeOptions<T>): () => void;
    once<T = unknown>(opt: EventSubscribeOptions<T>): () => void;
    off<T = unknown>(opt: EventUnsubscribeOptions<T>): void;
    emit<T = unknown>(name: string, data?: T): void;
    reset(): void;
}

export interface MwComponentModule {
    define<P extends Record<string, unknown> = Record<string, unknown>>(
        name: string,
        factory: ComponentFactory<P>
    ): void;
    get(name: string): ComponentFactory | undefined;
    undefine(name: string): void;
    reset(): void;
    create(opt: { name: string; parent?: Node | null; [key: string]: unknown }): HTMLElement | SVGElement;
    onMount<T extends Node>(el: T, fn: (el: T) => void): T;
    onDestroy<T extends Node>(el: T, fn: (el: T) => void): T;
    mount<T extends Node>(target: T, parent: Node): T;
    destroy(target: Node | null | undefined): void;
    swap<T extends Node>(oldEl: Node | null | undefined, newEl: T): T | null;
    clear(parent: Node | null | undefined): void;
    replaceChildren<T extends Node>(parent: T, nodes: Array<Node | null | undefined>): T;
    render<Item = unknown>(
        parent: Node,
        items: Item[],
        name: string,
        extra?: { empty?: ElementChild | (() => ElementChild); [key: string]: unknown }
    ): Array<HTMLElement | SVGElement>;
}

export interface MwDataBindModule {
    use(binder: DataBinder | null): void;
    get<T = Record<string, unknown>>(root: HTMLElement, opt?: { binder?: DataBinder<T>; [key: string]: unknown }): T;
    set<T = Record<string, unknown>>(
        root: HTMLElement,
        values: T,
        opt?: { binder?: DataBinder<T>; [key: string]: unknown }
    ): HTMLElement;
    reset(root: HTMLElement, opt?: { binder?: DataBinder; [key: string]: unknown }): HTMLElement;
}

export interface MwDataModule {
    configure(opt?: DataConfig): void;
    getConfig(): Required<DataConfig>;
    use(adapter: DataAdapter | null): void;
    use(key: string, adapter: DataAdapter | null): void;
    intercept(fn: DataInterceptor): () => void;
    clearInterceptors(): void;
    bind: MwDataBindModule;
    select<T = unknown, R = unknown>(opt: DataOptions<R>): Promise<T>;
    count<R = unknown>(opt: DataOptions<R>): Promise<number>;
    insert<T = unknown>(opt: DataOptions<T>): Promise<DataRow<T>>;
    update<T = unknown>(opt: DataOptions<T>): Promise<DataRow<T> | null>;
    delete<T = unknown>(opt: DataOptions): Promise<DataRow<T> | null>;
    clear(opt: DataOptions): Promise<boolean>;
}

export interface MwLibrary {
    version: string;
    element: MwElementModule;
    event: MwEventModule;
    component: MwComponentModule;
    data: MwDataModule;
    createInstance(): MwLibrary;
}

export declare const version: string;
export declare const element: MwElementModule;
export declare const h: MwElementModule['h'];
export declare const event: MwEventModule;
export declare const component: MwComponentModule;
export declare const data: MwDataModule;
export declare const createInstance: () => MwLibrary;
declare const mw: MwLibrary;
export default mw;
export as namespace mw;
