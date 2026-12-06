import type { MwLibrary } from '../mw';

export type UiContent = Node | Node[] | string;
export type ToastType = 'info' | 'success' | 'warn' | 'error';
export type ToastPosition =
    | 'top-right'
    | 'top-left'
    | 'top-center'
    | 'bottom-right'
    | 'bottom-left'
    | 'bottom-center';

export interface UiPluginOptions {
    injectStyles?: boolean;
    toastPosition?: ToastPosition;
    toastDuration?: number;
}

export interface ToastAction {
    label: string;
    onClick?: () => void;
}

export interface ToastOptions {
    message: string;
    type?: ToastType;
    duration?: number;
    position?: ToastPosition;
    action?: ToastAction;
    onClose?: () => void;
}

export interface ToastHandle {
    el: HTMLElement;
    close(): void;
}

export interface ModalOptions {
    title?: string;
    body?: UiContent;
    footer?: UiContent;
    width?: string;
    closable?: boolean;
    closeOnBackdrop?: boolean;
    closeOnEsc?: boolean;
    onClose?: () => void;
}

export interface ModalHandle {
    el: HTMLElement;
    dialogEl: HTMLElement;
    close(): void;
}

export interface ConfirmOptions {
    title?: string;
    message: UiContent;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
    closable?: boolean;
    closeOnBackdrop?: boolean;
    closeOnEsc?: boolean;
}

export interface TabItem {
    id: string;
    label?: string;
    content?: UiContent | (() => UiContent | null | false | void);
    disabled?: boolean;
}

export interface TabsOptions {
    target?: Node;
    items: TabItem[];
    active?: string;
    onChange?: (ctx: { id: string; prevId: string | null }) => void;
}

export interface TabsHandle {
    el: HTMLElement;
    select(spec: { id: string }): void;
    current(): string | null;
    destroy(): void;
}

export interface DropdownItem {
    id?: string;
    label?: string;
    danger?: boolean;
    disabled?: boolean;
    divider?: boolean;
    onClick?: (ctx: { item: DropdownItem }) => void;
}

export interface DropdownOptions {
    target?: Node;
    trigger: string | Node;
    items: DropdownItem[];
    align?: 'left' | 'right';
    onSelect?: (ctx: { item: DropdownItem; id?: string }) => void;
}

export interface DropdownHandle {
    el: HTMLElement;
    open(): void;
    close(): void;
    toggle(): void;
    isOpen(): boolean;
    destroy(): void;
}

export interface MwUiModule {
    configure(spec: UiPluginOptions): void;
    toast(spec: ToastOptions): ToastHandle;
    modal(spec: ModalOptions): ModalHandle;
    confirm(spec: ConfirmOptions): Promise<boolean>;
    tabs(spec: TabsOptions): TabsHandle;
    dropdown(spec: DropdownOptions): DropdownHandle;
}

export declare function ui(ctx: { mw: MwLibrary; options?: UiPluginOptions }): void;
export default ui;
