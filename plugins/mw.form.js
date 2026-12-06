/**
 * mw.form.js v1.4.2 — Optional zero-dependency table-layout form plugin for micro-web
 * Declarative <th>/<td> table form with cols/colspan packing, validation, dirty tracking,
 * custom/display fields, and shared --mw-ui-* CSS-variable theming.
 * Browser: load after mw.js / mw.min.js to auto-register mw.form
 * ESM/CJS: mw.use({ plugin: form, options: { injectStyles: true } })
 */

(function(global) {
    'use strict';

    const isCommonJS = typeof module !== 'undefined' && module.exports;
    const hasOwn = Object.prototype.hasOwnProperty;
    const STYLE_ID = 'mw-form-styles';
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const BASE_CSS = [
        '.mw-form{background:var(--mw-ui-surface,#fff);color:var(--mw-ui-ink,#0f172a);border:1px solid var(--mw-ui-border,#e2e8f0);border-radius:var(--mw-ui-radius,10px);overflow:hidden;}',
        '.mw-form-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;line-height:1.45;}',
        '.mw-form-th{width:140px;padding:11px 14px;text-align:left;vertical-align:top;font-weight:700;font-size:12px;color:var(--mw-ui-muted,#64748b);background:var(--mw-ui-bg,#f8fafc);border-bottom:1px solid var(--mw-ui-border,#e2e8f0);border-right:1px solid var(--mw-ui-border,#e2e8f0);word-break:keep-all;}',
        '.mw-form-td{padding:9px 14px;vertical-align:top;border-bottom:1px solid var(--mw-ui-border,#e2e8f0);border-right:1px solid var(--mw-ui-border,#e2e8f0);}',
        '.mw-form-td:last-child,.mw-form-pad:last-child{border-right:0;}',
        '.mw-form-pad{padding:0;background:var(--mw-ui-surface,#fff);border-bottom:1px solid var(--mw-ui-border,#e2e8f0);}',
        '.mw-form-tr:last-child .mw-form-th,.mw-form-tr:last-child .mw-form-td,.mw-form-tr:last-child .mw-form-pad{border-bottom:0;}',
        '.mw-form-req{color:var(--mw-ui-danger,#e03131);margin-left:3px;}',
        '.mw-form-input,.mw-form-select,.mw-form-textarea{width:100%;font:inherit;font-size:13px;padding:7px 10px;border:1px solid var(--mw-ui-border,#e2e8f0);border-radius:7px;background:var(--mw-ui-surface,#fff);color:var(--mw-ui-ink,#0f172a);box-sizing:border-box;transition:border-color .15s;}',
        '.mw-form-input:focus,.mw-form-select:focus,.mw-form-textarea:focus{outline:none;border-color:var(--mw-ui-accent,#3b5bdb);}',
        '.mw-form-input:disabled,.mw-form-select:disabled,.mw-form-textarea:disabled{opacity:.6;cursor:not-allowed;background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-form-input[readonly],.mw-form-textarea[readonly]{background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-form-input[type="color"]{width:48px;height:34px;padding:2px;cursor:pointer;}',
        '.mw-form-input[type="range"]{padding:0;border:0;background:none;accent-color:var(--mw-ui-accent,#3b5bdb);}',
        '.mw-form-textarea{min-height:84px;resize:vertical;}',
        '.mw-form-group{display:flex;flex-wrap:wrap;gap:10px 16px;padding:5px 0;align-items:center;}',
        '.mw-form-choice{display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;user-select:none;}',
        '.mw-form-display{display:block;padding:6px 2px;min-height:32px;color:var(--mw-ui-ink,#0f172a);word-break:break-word;}',
        '.mw-form-help{margin-top:4px;font-size:11px;color:var(--mw-ui-muted,#64748b);}',
        '.mw-form-error{margin-top:4px;font-size:12px;font-weight:600;color:var(--mw-ui-danger,#e03131);}',
        '.mw-form-td.is-invalid .mw-form-input,.mw-form-td.is-invalid .mw-form-select,.mw-form-td.is-invalid .mw-form-textarea{border-color:var(--mw-ui-danger,#e03131);}',
        '.mw-form-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 14px;border-top:1px solid var(--mw-ui-border,#e2e8f0);background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-form-btn{font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;border:1px solid var(--mw-ui-border,#e2e8f0);background:var(--mw-ui-surface,#fff);color:var(--mw-ui-ink,#0f172a);cursor:pointer;}',
        '.mw-form-btn:hover:not(:disabled){background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-form-btn:disabled{opacity:.5;cursor:not-allowed;}',
        '.mw-form-btn-primary{background:var(--mw-ui-accent,#3b5bdb);border-color:var(--mw-ui-accent,#3b5bdb);color:var(--mw-ui-accent-ink,#fff);}',
        '.mw-form-btn-primary:hover:not(:disabled){filter:brightness(.94);background:var(--mw-ui-accent,#3b5bdb);}',
        '@media(max-width:640px){.mw-form-table,.mw-form-table tbody,.mw-form-tr,.mw-form-th,.mw-form-td{display:block;width:100%;}.mw-form-th{border-right:0;padding:8px 12px 4px;border-bottom:0;}.mw-form-td{border-right:0;padding:4px 12px 10px;}.mw-form-pad{display:none;}}'
    ].join('');

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function normalizeOptions(options) {
        if (!Array.isArray(options)) return [];
        const out = [];
        for (let i = 0; i < options.length; i++) {
            const o = options[i];
            if (isPlainObject(o)) {
                out.push({
                    value: o.value !== undefined ? String(o.value) : '',
                    label: o.label !== undefined ? String(o.label) : String(o.value !== undefined ? o.value : '')
                });
            } else {
                const s = String(o);
                out.push({ value: s, label: s });
            }
        }
        return out;
    }

    function cloneValue(v) {
        return Array.isArray(v) ? v.slice() : v;
    }

    function cloneMap(obj) {
        const out = {};
        if (!isPlainObject(obj)) return out;
        const keys = Object.keys(obj);
        for (let i = 0; i < keys.length; i++) {
            out[keys[i]] = cloneValue(obj[keys[i]]);
        }
        return out;
    }

    function valuesEqual(a, b) {
        if (a === b) return true;
        if (Array.isArray(a) && Array.isArray(b)) {
            if (a.length !== b.length) return false;
            for (let i = 0; i < a.length; i++) {
                if (a[i] !== b[i]) return false;
            }
            return true;
        }
        return false;
    }

    function isEmptyValue(val, type) {
        if (val === undefined || val === null) return true;
        if (type === 'checkbox') {
            return Array.isArray(val) ? val.length === 0 : val !== true;
        }
        if (type === 'file') {
            return typeof val.length !== 'number' || val.length === 0;
        }
        if (Array.isArray(val)) return val.length === 0;
        if (typeof val === 'string') return val.trim() === '';
        if (typeof val === 'number') return Number.isNaN(val);
        return false;
    }

    function safeFocus(el) {
        if (el && typeof el.focus === 'function') {
            try { el.focus(); } catch (_) {}
        }
    }

    function formPlugin(ctx) {
        const mw = ctx && ctx.mw;
        const pluginOptions = ctx && ctx.options;
        if (!mw) {
            throw new Error('mw.form plugin requires a "mw" instance');
        }

        const h = mw.element.h;
        const render = mw.component.render;
        const destroy = mw.component.destroy;

        let config = {
            injectStyles: pluginOptions && pluginOptions.injectStyles !== undefined ? Boolean(pluginOptions.injectStyles) : true
        };
        let idSeq = 0;

        function ensureStyles() {
            if (!config.injectStyles) return;
            if (typeof document === 'undefined' || !document.head) return;
            if (typeof document.getElementById === 'function' && document.getElementById(STYLE_ID)) return;
            document.head.appendChild(h({ tag: 'style', id: STYLE_ID, text: BASE_CSS }));
        }

        function createForm(spec) {
            if (!isPlainObject(spec)) {
                throw new Error('mw.form requires an options object');
            }
            if (!Array.isArray(spec.fields) || spec.fields.length === 0) {
                throw new Error('mw.form requires a non-empty "fields" array');
            }
            ensureStyles();

            const formId = 'mw-form-' + (++idSeq);
            const cols = typeof spec.cols === 'number' && spec.cols >= 1 ? Math.floor(spec.cols) : 2;
            const onSubmit = typeof spec.onSubmit === 'function' ? spec.onSubmit : null;
            const onReset = typeof spec.onReset === 'function' ? spec.onReset : null;
            const onChange = typeof spec.onChange === 'function' ? spec.onChange : null;

            const fields = spec.fields.map(function(f) {
                if (!isPlainObject(f) || typeof f.name !== 'string' || f.name === '') {
                    throw new Error('mw.form: each field requires a non-empty string "name"');
                }
                const type = f.type || 'text';
                const options = normalizeOptions(f.options);
                const multiCheckbox = type === 'checkbox' && options.length > 0;
                const span = typeof f.colspan === 'number' && f.colspan >= 1
                    ? Math.min(cols, Math.floor(f.colspan))
                    : 1;
                return {
                    name: f.name,
                    label: f.label !== undefined ? String(f.label) : f.name,
                    type: type,
                    multiCheckbox: multiCheckbox,
                    options: options,
                    colspan: span,
                    required: f.required || false,
                    min: f.min,
                    max: f.max,
                    step: f.step,
                    accept: f.accept !== undefined ? String(f.accept) : undefined,
                    multiple: Boolean(f.multiple),
                    minLength: f.minLength,
                    maxLength: f.maxLength,
                    pattern: f.pattern,
                    validate: typeof f.validate === 'function' ? f.validate : null,
                    checkLabel: f.checkLabel !== undefined ? String(f.checkLabel) : '',
                    placeholder: f.placeholder !== undefined ? String(f.placeholder) : undefined,
                    help: f.help !== undefined ? String(f.help) : '',
                    disabled: Boolean(f.disabled),
                    readonly: Boolean(f.readonly),
                    defaultValue: f.defaultValue,
                    render: typeof f.render === 'function' ? f.render : null
                };
            });

            const fieldRefs = new Map();
            const customValues = {};
            const displayValues = {};
            let formDisabled = false;
            let baseline = {};

            function defaultForField(f) {
                if (f.defaultValue !== undefined) return cloneValue(f.defaultValue);
                if (f.type === 'checkbox') return f.multiCheckbox ? [] : false;
                if (f.type === 'number' || f.type === 'radio' || f.type === 'file') return null;
                if (f.type === 'range') return typeof f.min === 'number' ? f.min : 0;
                if (f.type === 'select') return f.options.length > 0 ? f.options[0].value : '';
                return '';
            }

            function readFieldValue(f) {
                const ref = fieldRefs.get(f.name);
                if (!ref) return null;
                if (f.type === 'custom') return hasOwn.call(customValues, f.name) ? cloneValue(customValues[f.name]) : null;
                if (f.type === 'display') return hasOwn.call(displayValues, f.name) ? displayValues[f.name] : '';
                if (f.type === 'file') return ref.inputs[0].files || [];
                if (f.type === 'checkbox') {
                    if (f.multiCheckbox) {
                        const arr = [];
                        for (let i = 0; i < ref.inputs.length; i++) {
                            if (ref.inputs[i].checked) arr.push(ref.inputs[i].value);
                        }
                        return arr;
                    }
                    return Boolean(ref.inputs[0].checked);
                }
                if (f.type === 'radio') {
                    for (let i = 0; i < ref.inputs.length; i++) {
                        if (ref.inputs[i].checked) return ref.inputs[i].value;
                    }
                    return null;
                }
                if (f.type === 'number' || f.type === 'range') {
                    const raw = ref.inputs[0].value;
                    if (raw === '' || raw === null || raw === undefined) return null;
                    const num = Number(raw);
                    return Number.isFinite(num) ? num : null;
                }
                return ref.inputs[0].value;
            }

            function writeFieldValue(f, val) {
                const ref = fieldRefs.get(f.name);
                if (!ref) return;
                if (f.type === 'custom') {
                    customValues[f.name] = cloneValue(val);
                    if (f.render) {
                        const out = f.render({
                            value: cloneValue(val),
                            values: getValues(),
                            setValue: function(nextVal) {
                                customValues[f.name] = cloneValue(nextVal);
                                notifyChange(f.name);
                            }
                        });
                        render({ target: ref.customHost, children: out !== undefined ? out : null });
                    }
                    return;
                }
                if (f.type === 'display') {
                    displayValues[f.name] = (val === undefined || val === null) ? '' : val;
                    render({ target: ref.displayEl, text: String(displayValues[f.name]) });
                    return;
                }
                if (f.type === 'checkbox') {
                    if (f.multiCheckbox) {
                        const arr = Array.isArray(val) ? val.map(String) : [];
                        for (let i = 0; i < ref.inputs.length; i++) {
                            ref.inputs[i].checked = arr.indexOf(ref.inputs[i].value) !== -1;
                        }
                    } else {
                        ref.inputs[0].checked = Boolean(val);
                    }
                    return;
                }
                if (f.type === 'radio') {
                    const target = (val === undefined || val === null) ? null : String(val);
                    for (let i = 0; i < ref.inputs.length; i++) {
                        ref.inputs[i].checked = (target !== null && ref.inputs[i].value === target);
                    }
                    return;
                }
                if (f.type === 'file') {
                    if (val === undefined || val === null || val === '') {
                        ref.inputs[0].value = '';
                    }
                    return;
                }
                if (f.type === 'select') {
                    ref.inputs[0].value = (val === undefined || val === null) ? '' : String(val);
                    return;
                }
                ref.inputs[0].value = (val === undefined || val === null) ? '' : String(val);
            }

            function getValues() {
                const out = {};
                for (let i = 0; i < fields.length; i++) {
                    out[fields[i].name] = readFieldValue(fields[i]);
                }
                return out;
            }

            function setFieldError(name, message) {
                const ref = fieldRefs.get(name);
                if (!ref) return;
                const hasErr = Boolean(message);
                render({ target: ref.td, classToggle: { 'is-invalid': hasErr } });
                render({
                    target: ref.errEl,
                    style: { display: hasErr ? '' : 'none' },
                    text: hasErr ? String(message) : ''
                });
                for (let i = 0; i < ref.inputs.length; i++) {
                    render({ target: ref.inputs[i], 'aria-invalid': hasErr ? 'true' : null });
                }
            }

            function clearErrors() {
                for (let i = 0; i < fields.length; i++) {
                    setFieldError(fields[i].name, null);
                }
            }

            function notifyChange(name) {
                const ref = fieldRefs.get(name);
                if (ref && ref.td.getAttribute('class') && ref.td.getAttribute('class').indexOf('is-invalid') !== -1) {
                    const vals = getValues();
                    setFieldError(name, validateSingleField(ref.field, vals[name], vals));
                }
                if (onChange) {
                    const values = getValues();
                    onChange({ name: name, value: values[name], values: values });
                }
            }

            function validateSingleField(f, val, allValues) {
                if (f.required && isEmptyValue(val, f.type)) {
                    return typeof f.required === 'string' ? f.required : (f.label + ' is required.');
                }
                if (!isEmptyValue(val, f.type)) {
                    if (f.type === 'email' && !EMAIL_RE.test(String(val))) {
                        return 'Please enter a valid email address.';
                    }
                    if ((f.type === 'number' || f.type === 'range') && typeof val === 'number') {
                        if (typeof f.min === 'number' && val < f.min) return f.label + ' must be at least ' + f.min + '.';
                        if (typeof f.max === 'number' && val > f.max) return f.label + ' must be at most ' + f.max + '.';
                    }
                    if (typeof val === 'string') {
                        if (typeof f.minLength === 'number' && val.length < f.minLength) {
                            return f.label + ' must be at least ' + f.minLength + ' characters.';
                        }
                        if (typeof f.maxLength === 'number' && val.length > f.maxLength) {
                            return f.label + ' must be at most ' + f.maxLength + ' characters.';
                        }
                        if (f.pattern) {
                            const re = f.pattern instanceof RegExp ? f.pattern : new RegExp(String(f.pattern));
                            if (!re.test(val)) return f.label + ' format is invalid.';
                        }
                    }
                }
                if (f.validate) {
                    const res = f.validate({ value: val, values: allValues });
                    if (typeof res === 'string' && res !== '') return res;
                    if (res === false) return f.label + ' is invalid.';
                }
                return null;
            }

            function validate() {
                const values = getValues();
                const errors = {};
                let firstInvalid = null;

                for (let i = 0; i < fields.length; i++) {
                    const f = fields[i];
                    const err = validateSingleField(f, values[f.name], values);
                    setFieldError(f.name, err);
                    if (err) {
                        errors[f.name] = err;
                        if (!firstInvalid) {
                            const ref = fieldRefs.get(f.name);
                            if (ref && ref.inputs.length > 0) firstInvalid = ref.inputs[0];
                        }
                    }
                }

                if (firstInvalid) safeFocus(firstInvalid);
                return {
                    valid: Object.keys(errors).length === 0,
                    errors: errors,
                    values: values
                };
            }

            // Build table rows with exact colspan packing
            const trs = [];
            let curCells = [];
            let usedSlots = 0;

            function flushRow() {
                if (curCells.length === 0) return;
                if (usedSlots < cols) {
                    curCells.push(h({ tag: 'td', class: 'mw-form-pad', colspan: (cols - usedSlots) * 2 }));
                }
                trs.push(h({ tag: 'tr', class: 'mw-form-tr', children: curCells }));
                curCells = [];
                usedSlots = 0;
            }

            for (let i = 0; i < fields.length; i++) {
                const f = fields[i];
                if (usedSlots + f.colspan > cols) flushRow();

                const inputId = formId + '-' + f.name;
                const inputs = [];
                let controlNode = null;
                let displayEl = null;
                let customHost = null;

                if (f.type === 'textarea') {
                    const ta = h({
                        tag: 'textarea',
                        id: inputId,
                        name: f.name,
                        class: 'mw-form-textarea',
                        placeholder: f.placeholder,
                        disabled: f.disabled,
                        readonly: f.readonly,
                        onInput: function() { notifyChange(f.name); }
                    });
                    inputs.push(ta);
                    controlNode = ta;
                } else if (f.type === 'select') {
                    const sel = h({
                        tag: 'select',
                        id: inputId,
                        name: f.name,
                        class: 'mw-form-select',
                        disabled: f.disabled,
                        onChange: function() { notifyChange(f.name); },
                        children: f.options.map(function(o) {
                            return h({ tag: 'option', value: o.value, text: o.label });
                        })
                    });
                    inputs.push(sel);
                    controlNode = sel;
                } else if (f.type === 'radio') {
                    const items = f.options.map(function(o) {
                        const inp = h({
                            tag: 'input',
                            type: 'radio',
                            name: f.name,
                            value: o.value,
                            disabled: f.disabled,
                            onChange: function() { notifyChange(f.name); }
                        });
                        inputs.push(inp);
                        return h({ tag: 'label', class: 'mw-form-choice', children: [inp, o.label] });
                    });
                    controlNode = h({ tag: 'div', class: 'mw-form-group', children: items });
                } else if (f.type === 'checkbox') {
                    if (f.multiCheckbox) {
                        const items = f.options.map(function(o) {
                            const inp = h({
                                tag: 'input',
                                type: 'checkbox',
                                name: f.name,
                                value: o.value,
                                disabled: f.disabled,
                                onChange: function() { notifyChange(f.name); }
                            });
                            inputs.push(inp);
                            return h({ tag: 'label', class: 'mw-form-choice', children: [inp, o.label] });
                        });
                        controlNode = h({ tag: 'div', class: 'mw-form-group', children: items });
                    } else {
                        const inp = h({
                            tag: 'input',
                            id: inputId,
                            type: 'checkbox',
                            name: f.name,
                            disabled: f.disabled,
                            onChange: function() { notifyChange(f.name); }
                        });
                        inputs.push(inp);
                        controlNode = h({
                            tag: 'div',
                            class: 'mw-form-group',
                            children: h({ tag: 'label', class: 'mw-form-choice', children: f.checkLabel ? [inp, f.checkLabel] : [inp] })
                        });
                    }
                } else if (f.type === 'display') {
                    displayEl = h({ tag: 'span', class: 'mw-form-display', 'data-mw-bind': f.name });
                    controlNode = displayEl;
                } else if (f.type === 'custom') {
                    customHost = h({ tag: 'div', class: 'mw-form-custom' });
                    controlNode = customHost;
                } else {
                    const inpProps = {
                        tag: 'input',
                        id: inputId,
                        type: f.type,
                        name: f.name,
                        class: 'mw-form-input',
                        placeholder: f.placeholder,
                        min: f.min !== undefined ? f.min : null,
                        max: f.max !== undefined ? f.max : null,
                        step: f.step !== undefined ? f.step : null,
                        accept: f.accept !== undefined ? f.accept : null,
                        disabled: f.disabled,
                        readonly: f.readonly
                    };
                    if (f.type === 'file') {
                        if (f.multiple) inpProps.multiple = true;
                        inpProps.onChange = function() { notifyChange(f.name); };
                    } else {
                        inpProps.onInput = function() { notifyChange(f.name); };
                    }
                    const inp = h(inpProps);
                    inputs.push(inp);
                    controlNode = inp;
                }

                const errEl = h({ tag: 'div', class: 'mw-form-error', role: 'alert', style: { display: 'none' } });
                const tdChildren = [controlNode];
                if (f.help) tdChildren.push(h({ tag: 'div', class: 'mw-form-help', text: f.help }));
                tdChildren.push(errEl);

                const labelChildren = f.required
                    ? [f.label, h({ tag: 'span', class: 'mw-form-req', 'aria-hidden': 'true', text: '*' })]
                    : f.label;
                const thContent = (inputs.length === 1 && inputs[0].getAttribute('id'))
                    ? h({ tag: 'label', for: inputId, children: labelChildren })
                    : labelChildren;

                const th = h({ tag: 'th', class: 'mw-form-th', scope: 'row', children: thContent });
                const td = h({
                    tag: 'td',
                    class: 'mw-form-td',
                    colspan: f.colspan > 1 ? (f.colspan * 2 - 1) : null,
                    children: tdChildren
                });

                fieldRefs.set(f.name, {
                    field: f,
                    td: td,
                    errEl: errEl,
                    inputs: inputs,
                    displayEl: displayEl,
                    customHost: customHost
                });

                curCells.push(th, td);
                usedSlots += f.colspan;
                if (usedSlots >= cols) flushRow();
            }
            flushRow();

            const footBtns = [];
            let submitBtn = null;
            let resetBtn = null;

            if (typeof spec.resetText === 'string' && spec.resetText !== '') {
                resetBtn = h({
                    tag: 'button',
                    type: 'button',
                    class: 'mw-form-btn',
                    text: spec.resetText,
                    onClick: function() { api.reset(); }
                });
                footBtns.push(resetBtn);
            }

            const showSubmit = typeof spec.submitText === 'string'
                ? spec.submitText !== ''
                : (Boolean(onSubmit) && spec.submitText !== false);
            if (showSubmit) {
                submitBtn = h({
                    tag: 'button',
                    type: 'submit',
                    class: 'mw-form-btn mw-form-btn-primary',
                    text: typeof spec.submitText === 'string' ? spec.submitText : 'Submit'
                });
                footBtns.push(submitBtn);
            }

            const formChildren = [
                h({
                    tag: 'table',
                    class: 'mw-form-table',
                    children: h({ tag: 'tbody', children: trs })
                })
            ];
            if (footBtns.length > 0) {
                formChildren.push(h({ tag: 'div', class: 'mw-form-foot', children: footBtns }));
            }

            const rootEl = h({
                tag: 'form',
                class: 'mw-form',
                novalidate: true,
                onSubmit: function(e) {
                    if (e && typeof e.preventDefault === 'function') e.preventDefault();
                    if (formDisabled) return;
                    const res = validate();
                    if (res.valid && onSubmit) {
                        onSubmit({ values: res.values, form: api });
                    }
                },
                children: formChildren
            });

            function applyValues(valuesMap, replaceAll) {
                for (let i = 0; i < fields.length; i++) {
                    const f = fields[i];
                    if (isPlainObject(valuesMap) && hasOwn.call(valuesMap, f.name) && valuesMap[f.name] !== undefined) {
                        writeFieldValue(f, valuesMap[f.name]);
                    } else if (replaceAll) {
                        writeFieldValue(f, defaultForField(f));
                    }
                }
            }

            const api = {
                el: rootEl,

                get: getValues,

                set: function(opt) {
                    const vals = opt && opt.values;
                    if (!isPlainObject(vals)) return;
                    applyValues(vals, false);
                    clearErrors();
                    baseline = cloneMap(getValues());
                },

                reset: function() {
                    applyValues(baseline, true);
                    clearErrors();
                    if (onReset) onReset({ values: getValues(), form: api });
                },

                clear: function() {
                    applyValues(null, true);
                    clearErrors();
                    baseline = cloneMap(getValues());
                },

                validate: validate,

                setErrors: function(opt) {
                    const map = opt && opt.errors;
                    if (!isPlainObject(map)) return;
                    clearErrors();
                    let firstInvalid = null;
                    for (let i = 0; i < fields.length; i++) {
                        const name = fields[i].name;
                        if (hasOwn.call(map, name) && map[name]) {
                            setFieldError(name, map[name]);
                            if (!firstInvalid) {
                                const ref = fieldRefs.get(name);
                                if (ref && ref.inputs.length > 0) firstInvalid = ref.inputs[0];
                            }
                        }
                    }
                    if (firstInvalid) safeFocus(firstInvalid);
                },

                clearErrors: clearErrors,

                isDirty: function() {
                    const current = getValues();
                    for (let i = 0; i < fields.length; i++) {
                        const k = fields[i].name;
                        if (!valuesEqual(current[k], baseline[k])) return true;
                    }
                    return false;
                },

                setDisabled: function(opt) {
                    formDisabled = Boolean(opt && opt.disabled);
                    fieldRefs.forEach(function(ref) {
                        const dis = formDisabled || ref.field.disabled;
                        for (let i = 0; i < ref.inputs.length; i++) {
                            render({ target: ref.inputs[i], disabled: dis });
                        }
                    });
                    if (submitBtn) render({ target: submitBtn, disabled: formDisabled });
                    if (resetBtn) render({ target: resetBtn, disabled: formDisabled });
                },

                destroy: function() {
                    destroy({ target: rootEl });
                }
            };

            // Initialize defaults + optional initial values
            applyValues(spec.values, true);
            baseline = cloneMap(getValues());

            if (spec.target) {
                render({ target: spec.target, children: rootEl });
            }

            return api;
        }

        createForm.configure = function(opt) {
            if (!isPlainObject(opt)) return;
            if (opt.injectStyles !== undefined) config.injectStyles = Boolean(opt.injectStyles);
        };

        mw.form = createForm;
    }

    if (isCommonJS) {
        module.exports = formPlugin;
    } else {
        global.mwForm = formPlugin;
        if (global.mw && typeof global.mw.use === 'function') {
            global.mw.use({ plugin: formPlugin });
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);
