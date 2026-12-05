import type { MwLibrary } from '../mw';

export type RouterMode = 'hash' | 'history' | 'memory';
export type QueryMap = Record<string, string | string[]>;
export type RouteView = Node | Node[] | string | null | false | void;

export interface RouteState {
    path: string;
    fullPath: string;
    pattern: string | null;
    params: Record<string, string>;
    query: QueryMap;
    meta: Record<string, unknown>;
    matched: boolean;
}

export interface RouteContext extends RouteState {
    router: MwRouterInstance;
}

export interface RouteDefinition {
    path: string;
    render?: (ctx: RouteContext) => RouteView | Promise<RouteView>;
    redirect?: string;
    meta?: Record<string, unknown>;
}

export interface RouterGuardContext {
    to: RouteState;
    from: RouteState | null;
}

export type RouterGuardResult = boolean | string | void | Promise<boolean | string | void>;

export interface RouterChangePayload {
    to: RouteState;
    from: RouteState | null;
}

export interface RouterOptions {
    target?: Node;
    routes: RouteDefinition[];
    mode?: RouterMode;
    base?: string;
    initialPath?: string;
    notFound?: (ctx: RouteContext) => RouteView | Promise<RouteView>;
    before?: (ctx: RouterGuardContext) => RouterGuardResult;
    interceptLinks?: boolean;
}

export interface MwRouterInstance {
    start(): MwRouterInstance;
    stop(): void;
    go(spec: { path: string; query?: Record<string, unknown>; replace?: boolean }): void | Promise<void>;
    back(): void | Promise<void>;
    forward(): void | Promise<void>;
    current(): RouteState | null;
    href(spec: { path: string; query?: Record<string, unknown> }): string;
    on(spec: { handler: (payload: RouterChangePayload, eventName: string) => void; owner?: Node }): () => void;
}

export interface MwRouterModule {
    (spec: RouterOptions): MwRouterInstance;
}

export interface RouterPluginOptions {
    mode?: RouterMode;
    base?: string;
}

export declare function router(ctx: { mw: MwLibrary; options?: RouterPluginOptions }): void;
export default router;
