import type { MwLibrary } from '../mw';

export type FormFieldType =
    | 'text'
    | 'password'
    | 'email'
    | 'number'
    | 'range'
    | 'color'
    | 'file'
    | 'date'
    | 'tel'
    | 'url'
    | 'textarea'
    | 'select'
    | 'radio'
    | 'checkbox'
    | 'display'
    | 'custom';

export type FormOptionItem = string | { value: string | number; label: string };

export interface FormField {
    name: string;
    label?: string;
    type?: FormFieldType;
    colspan?: number;
    required?: boolean | string;
    min?: number;
    max?: number;
    step?: number | string;
    accept?: string;
    multiple?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp | string;
    validate?: (ctx: { value: unknown; values: Record<string, unknown> }) => string | boolean | null | void;
    options?: FormOptionItem[];
    checkLabel?: string;
    placeholder?: string;
    help?: string;
    disabled?: boolean;
    readonly?: boolean;
    defaultValue?: unknown;
    render?: (ctx: {
        value: unknown;
        values: Record<string, unknown>;
        setValue: (next: unknown) => void;
    }) => Node | Node[] | string | null | false | void;
}

export interface FormOptions<T extends Record<string, unknown> = Record<string, unknown>> {
    target?: Node;
    cols?: number;
    fields: FormField[];
    values?: Partial<T>;
    submitText?: string | false;
    resetText?: string;
    onSubmit?: (ctx: { values: T; form: FormHandle<T> }) => void;
    onReset?: (ctx: { values: T; form: FormHandle<T> }) => void;
    onChange?: (ctx: { name: string; value: unknown; values: T }) => void;
}

export interface FormValidationResult<T extends Record<string, unknown> = Record<string, unknown>> {
    valid: boolean;
    errors: Record<string, string>;
    values: T;
}

export interface FormHandle<T extends Record<string, unknown> = Record<string, unknown>> {
    el: HTMLFormElement;
    get(): T;
    set(spec: { values: Partial<T> }): void;
    reset(): void;
    clear(): void;
    validate(): FormValidationResult<T>;
    setErrors(spec: { errors: Record<string, string | null | undefined> }): void;
    clearErrors(): void;
    isDirty(): boolean;
    setDisabled(spec: { disabled: boolean }): void;
    destroy(): void;
}

export interface FormPluginOptions {
    injectStyles?: boolean;
}

export interface MwFormModule {
    <T extends Record<string, unknown> = Record<string, unknown>>(spec: FormOptions<T>): FormHandle<T>;
    configure(spec: FormPluginOptions): void;
}

export declare function form(ctx: { mw: MwLibrary; options?: FormPluginOptions }): void;
export default form;
