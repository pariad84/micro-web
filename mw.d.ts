export type EventHandlerSpec =
    | EventListener
    | {
        handler: EventListener;
        options?: boolean | AddEventListenerOptions;
    };

export type DelegateListener = (event: Event, matchedTarget: Element) => void;

export type DelegateHandlerSpec =
    | DelegateListener
    | {
        handler: DelegateListener;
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
    classToggle?: Record<string, unknown>;
    attrs?: Record<string, string | number | boolean | null | undefined>;
    dataset?: Record<string, string | number | boolean | null | undefined>;
    style?: Record<string, string | number | null | undefined | false>;
    props?: Record<string, unknown>;
    text?: string | number | boolean | null;
    value?: string | number | null;
    event?: Record<string, EventHandlerSpec | null | false | undefined>;
    delegate?: Record<string, DelegateHandlerSpec | null | undefined | false>;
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
    autofocus?: boolean | null;
    draggable?: boolean | string | null;
    tabindex?: string | number | null;
    maxlength?: string | number | null;
    minlength?: string | number | null;
    pattern?: string | null;
    accept?: string | null;
    download?: string | boolean | null;
    width?: string | number | null;
    height?: string | number | null;
    min?: string | number | null;
    max?: string | number | null;
    step?: string | number | null;
    rows?: string | number | null;
    cols?: string | number | null;
    colspan?: string | number | null;
    rowspan?: string | number | null;
    autocomplete?: string | null;
    checked?: boolean;
    selected?: boolean;
    multiple?: boolean;
    indeterminate?: boolean;
    // Shorthand event handlers (e.g. onClick, onInput, onChange, onSubmit)
    [key: `on${Capitalize<string>}`]: EventHandlerSpec | null | false | undefined;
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
    page?: number;
    pageSize?: number;
}

export interface DataRow<T = unknown> {
    id: number | string;
    data: T;
}

export interface PaginateResult<T = unknown> {
    rows: Array<DataRow<T>>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export interface BatchUpdateItem<T = unknown> {
    id: string | number;
    data: T;
    replace?: boolean;
}

export interface DataOptions<T = unknown> {
    key: string;
    id?: string | number;
    ids?: Array<string | number>;
    data?: T;
    items?: Array<BatchUpdateItem<T> | T>;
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
    paginate?: (opt: DataOptions) => Promise<PaginateResult> | PaginateResult;
    insert?: (opt: DataOptions) => Promise<unknown> | unknown;
    insertMany?: (opt: DataOptions) => Promise<unknown[]> | unknown[];
    update?: (opt: DataOptions) => Promise<unknown> | unknown;
    updateMany?: (opt: DataOptions) => Promise<unknown[]> | unknown[];
    delete?: (opt: DataOptions) => Promise<unknown> | unknown;
    deleteMany?: (opt: DataOptions) => Promise<unknown[]> | unknown[];
    clear?: (opt: DataOptions) => Promise<unknown> | unknown;
}

export interface DataActionContext<T = unknown> {
    action: 'select' | 'count' | 'paginate' | 'insert' | 'insertMany' | 'update' | 'updateMany' | 'delete' | 'deleteMany' | 'clear';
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

export interface ComponentDefinition<P extends Record<string, unknown> = Record<string, unknown>> {
    name?: string;
    create: ComponentFactory<P>;
    update?: (el: HTMLElement | SVGElement, opt: P & { name: string; parent: null }) => void;
}

export type ComponentRef<P extends Record<string, unknown> = Record<string, unknown>> =
    | string
    | ComponentFactory<P>
    | ComponentDefinition<P>;

export interface ReadonlyStateBox<T> {
    get(): T;
    subscribe(fn: (value: T, prevValue: T) => void, owner?: Node): () => void;
    bind<E extends Node>(
        el: E,
        fn: (value: T, el: E, prevValue: T | undefined) => void,
        opt?: { immediate?: boolean }
    ): () => void;
    dispose(): void;
}

export interface StateBox<T> {
    get(): T;
    set(nextValue: T): T;
    update(updater: (current: T) => T): T;
    notify(): void;
    reset(): T;
    subscribe(fn: (value: T, prevValue: T) => void, owner?: Node): () => void;
    bind<E extends Node>(
        el: E,
        fn: (value: T, el: E, prevValue: T | undefined) => void,
        opt?: { immediate?: boolean }
    ): () => void;
}

export type StateDependency<T = unknown> = Pick<StateBox<T>, 'get' | 'subscribe'>;

export interface MwStateModule {
    <T>(initialValue: T): StateBox<T>;
    batch<T>(fn: () => T): T;
    computed<D, R>(dep: StateDependency<D>, computeFn: (val: D) => R, owner?: Node): ReadonlyStateBox<R>;
    computed<Deps extends readonly StateDependency<any>[], R>(
        deps: [...Deps],
        computeFn: (
            ...vals: { [K in keyof Deps]: Deps[K] extends StateDependency<infer V> ? V : never }
        ) => R,
        owner?: Node
    ): ReadonlyStateBox<R>;
}

export interface MwElementModule {
    create<K extends keyof HTMLElementTagNameMap>(opt: ElementOptions & { tagName: K }): HTMLElementTagNameMap[K];
    create<K extends keyof SVGElementTagNameMap>(opt: ElementOptions & { tagName: K }): SVGElementTagNameMap[K];
    create(opt?: ElementOptions): HTMLElement | SVGElement;
    h<K extends keyof HTMLElementTagNameMap>(tagName: K, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): HTMLElementTagNameMap[K];
    h<K extends keyof HTMLElementTagNameMap>(tagName: K, ...children: ElementChild[]): HTMLElementTagNameMap[K];
    h<K extends keyof SVGElementTagNameMap>(tagName: K, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): SVGElementTagNameMap[K];
    h<K extends keyof SVGElementTagNameMap>(tagName: K, ...children: ElementChild[]): SVGElementTagNameMap[K];
    h(tagName: string, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): HTMLElement | SVGElement;
    h(tagName: string, ...children: ElementChild[]): HTMLElement | SVGElement;
    svg<K extends keyof SVGElementTagNameMap>(tagName: K, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): SVGElementTagNameMap[K];
    svg<K extends keyof SVGElementTagNameMap>(tagName: K, ...children: ElementChild[]): SVGElementTagNameMap[K];
    svg(tagName: string, opt: Omit<ElementOptions, 'tagName'>, ...children: ElementChild[]): SVGElement;
    svg(tagName: string, ...children: ElementChild[]): SVGElement;
    patch<T extends HTMLElement | SVGElement>(el: T, opt?: ElementOptions | null): T;
}

export interface MwEventModule {
    debug: boolean;
    on<T = unknown>(opt: EventSubscribeOptions<T>): () => void;
    on<T = unknown>(
        name: string,
        handler: (payload: T, eventName: string) => void,
        ownerOrOpt?: Node | { owner?: Node }
    ): () => void;
    once<T = unknown>(opt: EventSubscribeOptions<T>): () => void;
    once<T = unknown>(
        name: string,
        handler: (payload: T, eventName: string) => void,
        ownerOrOpt?: Node | { owner?: Node }
    ): () => void;
    off<T = unknown>(opt: EventUnsubscribeOptions<T>): void;
    off<T = unknown>(name: string, handler?: (payload: T, eventName: string) => void): void;
    emit<T = unknown>(name: string, data?: T): void;
    reset(): void;
}

export interface MwComponentModule {
    define<P extends Record<string, unknown> = Record<string, unknown>>(
        name: string,
        factoryOrDef: ComponentFactory<P> | ComponentDefinition<P>
    ): void;
    get(name: string): ComponentFactory | undefined;
    undefine(name: string): void;
    reset(): void;
    create(opt: { name: ComponentRef; parent?: Node | null; [key: string]: unknown }): HTMLElement | SVGElement;
    create<P extends Record<string, unknown> = Record<string, unknown>>(
        factoryOrDef: ComponentFactory<P> | ComponentDefinition<P>,
        props?: P & { parent?: Node | null }
    ): HTMLElement | SVGElement;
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
        nameOrDef: ComponentRef<{ item: Item; index: number; [key: string]: unknown }>,
        extra?: {
            empty?: ElementChild | (() => ElementChild);
            key?: string | ((item: Item, index: number) => string | number);
            update?: (el: HTMLElement | SVGElement, opt: { name: string; item: Item; index: number; parent: null; [key: string]: unknown }) => void;
            [key: string]: unknown;
        }
    ): Array<HTMLElement | SVGElement>;
    render<T extends HTMLElement | SVGElement>(el: T, opt: Omit<ElementOptions, 'tagName'>): T;
    render<T extends Node>(parent: T, content?: ElementChild): T;
}

export interface MwDataBindModule {
    use(binder: DataBinder | null): void;
    get<T = Record<string, unknown>>(
        root: HTMLElement,
        opt?: { binder?: DataBinder<T>; coerce?: boolean; [key: string]: unknown }
    ): T;
    set<T = Record<string, unknown>>(
        root: HTMLElement,
        values: T,
        opt?: { binder?: DataBinder<T>; [key: string]: unknown }
    ): HTMLElement;
    reset(root: HTMLElement, opt?: { binder?: DataBinder; [key: string]: unknown }): HTMLElement;
}

export interface DataChangeEvent<T = unknown> {
    action: 'insert' | 'insertMany' | 'update' | 'updateMany' | 'delete' | 'deleteMany' | 'clear';
    key: string;
    row: DataRow<T> | Array<DataRow<T>> | null;
}

export interface DataCollection<T = unknown> {
    readonly key: string;
    use(adapter: DataAdapter | null): void;
    select(id: string | number): Promise<DataRow<T> | null>;
    select(queryOrOpt?: QueryOptions<T> | Omit<DataOptions<T>, 'key'>): Promise<Array<DataRow<T>>>;
    count(queryOrOpt?: QueryOptions<T> | Omit<DataOptions<T>, 'key'>): Promise<number>;
    paginate(queryOrOpt?: QueryOptions<T> | Omit<DataOptions<T>, 'key'>): Promise<PaginateResult<T>>;
    insert(data: T, opt?: { silent?: boolean }): Promise<DataRow<T>>;
    insertMany(items: T[], opt?: { silent?: boolean }): Promise<Array<DataRow<T>>>;
    update(id: string | number, data: Partial<T>, opt?: { replace?: boolean; silent?: boolean }): Promise<DataRow<T> | null>;
    updateMany(items: Array<BatchUpdateItem<T>>, opt?: { replace?: boolean; silent?: boolean }): Promise<Array<DataRow<T>>>;
    delete(id: string | number, opt?: { silent?: boolean }): Promise<DataRow<T> | null>;
    deleteMany(ids: Array<string | number>, opt?: { silent?: boolean }): Promise<Array<DataRow<T>>>;
    clear(opt?: { silent?: boolean }): Promise<boolean>;
    onChange(
        handler: (payload: DataChangeEvent<T>, eventName: string) => void,
        ownerOrOpt?: Node | { owner?: Node }
    ): () => void;
}

export interface MwDataModule {
    configure(opt?: DataConfig): void;
    getConfig(): Required<DataConfig>;
    use(adapter: DataAdapter | null): void;
    use(key: string, adapter: DataAdapter | null): void;
    intercept(fn: DataInterceptor): () => void;
    clearInterceptors(): void;
    bind: MwDataBindModule;
    collection<T = unknown>(key: string): DataCollection<T>;
    select<T = unknown, R = unknown>(opt: DataOptions<R>): Promise<T>;
    count<R = unknown>(opt: DataOptions<R>): Promise<number>;
    paginate<T = unknown>(opt: DataOptions<T>): Promise<PaginateResult<T>>;
    insert<T = unknown>(opt: DataOptions<T>): Promise<DataRow<T>>;
    insertMany<T = unknown>(opt: { key: string; data: T[]; silent?: boolean }): Promise<Array<DataRow<T>>>;
    update<T = unknown>(opt: DataOptions<T>): Promise<DataRow<T> | null>;
    updateMany<T = unknown>(opt: { key: string; items: Array<BatchUpdateItem<T>>; replace?: boolean; silent?: boolean }): Promise<Array<DataRow<T>>>;
    delete<T = unknown>(opt: DataOptions): Promise<DataRow<T> | null>;
    deleteMany<T = unknown>(opt: { key: string; ids: Array<string | number>; silent?: boolean }): Promise<Array<DataRow<T>>>;
    clear(opt: DataOptions): Promise<boolean>;
}

export interface MwLibrary {
    version: string;
    element: MwElementModule;
    event: MwEventModule;
    component: MwComponentModule;
    state: MwStateModule;
    data: MwDataModule;
    createInstance(): MwLibrary;
}

export declare const version: string;
export declare const element: MwElementModule;
export declare const h: MwElementModule['h'];
export declare const svg: MwElementModule['svg'];
export declare const event: MwEventModule;
export declare const component: MwComponentModule;
export declare const state: MwStateModule;
export declare const data: MwDataModule;
export declare const createInstance: () => MwLibrary;
declare const mw: MwLibrary;
export default mw;
export as namespace mw;
