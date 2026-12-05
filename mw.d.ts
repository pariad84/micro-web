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

export interface MwDataModule {
    get<T = Record<string, unknown>>(spec: { target: HTMLElement; coerce?: boolean }): T;
    set<T = Record<string, unknown>>(spec: { target: HTMLElement; values: T }): HTMLElement;
    reset(spec: { target: HTMLElement }): HTMLElement;
}

export type MwPlugin<Options = unknown> = (ctx: { mw: MwLibrary; options?: Options }) => void;

export interface MwLibrary {
    version: string;
    element: MwElementModule;
    component: MwComponentModule;
    event: MwEventModule;
    data: MwDataModule;
    use<Options = unknown>(spec: { plugin: MwPlugin<Options>; options?: Options }): MwLibrary;
    createInstance(): MwLibrary;
    [ext: string]: unknown;
}

export declare const version: string;
export declare const element: MwElementModule;
export declare const h: MwElementModule['h'];
export declare const svg: MwElementModule['svg'];
export declare const component: MwComponentModule;
export declare const event: MwEventModule;
export declare const data: MwDataModule;
export declare const use: MwLibrary['use'];
export declare const createInstance: () => MwLibrary;
declare const mw: MwLibrary;
export default mw;
export as namespace mw;
