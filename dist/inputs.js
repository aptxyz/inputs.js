class BindArray extends Array {
    unbind() {
        this.forEach(child => child.unbind());
    }
}
;
let inputs = (function (arg1, arg2, arg3) {
    inputs.init();
    let { addScope } = inputs;
    let { keys, options, fn } = analysisInput(arg1, arg2, arg3);
    let { scope: rawScope, once } = options;
    const scope = resolveScopeName(rawScope);
    options.scope = scope;
    let loop = false;
    let hasKeyup = false;
    const loopPositions = [];
    const holdPositions = [];
    const rawKeys = typeof arg1 === 'string' ? arg1 : Array.isArray(arg1) ? arg1.join(', ') : '';
    let _comboSep = options.combo;
    if (_comboSep === ' ')
        _comboSep = new RegExp(`(?<!\\${options.modify}) (?!\\${options.modify})`);
    keys = keys.map((k, keysIdx) => {
        const t = k.trim();
        const tokens = t.split(_comboSep).filter(e => e.trim());
        if (tokens.length <= 1) {
            let result = t;
            let hasLoop = false;
            const keyLoopLen = suffixLength(result, options.loop);
            if (keyLoopLen > 0) {
                hasLoop = true;
                loop = true;
                loopPositions.push([keysIdx, 0]);
                result = result.slice(0, -keyLoopLen);
            }
            const keyHoldLen = hasLoop ? 0 : suffixLength(result, options.hold);
            if (keyHoldLen > 0) {
                holdPositions.push([keysIdx, 0]);
                result = result.slice(0, -keyHoldLen);
            }
            const keyKeyupLen = suffixLength(result, options.keyup);
            if (keyKeyupLen > 0) {
                hasKeyup = true;
                result = result.slice(0, -keyKeyupLen);
            }
            return result;
        }
        const processed = tokens.map((token, i) => {
            let trimmed = token.trim();
            let hasLoop = false;
            const tokLoopLen = suffixLength(trimmed, options.loop);
            if (tokLoopLen > 0) {
                hasLoop = true;
                if (i === tokens.length - 1)
                    loopPositions.push([keysIdx, i]);
                trimmed = trimmed.slice(0, -tokLoopLen);
            }
            loop = loop || hasLoop;
            if (!hasLoop) {
                const tokHoldLen = suffixLength(trimmed, options.hold);
                if (tokHoldLen > 0) {
                    holdPositions.push([keysIdx, i]);
                    trimmed = trimmed.slice(0, -tokHoldLen);
                }
            }
            const tokKeyupLen = suffixLength(trimmed, options.keyup);
            if (tokKeyupLen > 0) {
                hasKeyup = true;
                trimmed = trimmed.slice(0, -tokKeyupLen);
            }
            return trimmed;
        });
        return processed.join(' ');
    });
    let stdKeys = standardizeKeys(keys, options);
    let keysStatus = keysToStatus(stdKeys);
    for (const [keysIdx, comboIdx] of loopPositions) {
        if (keysStatus[keysIdx] && keysStatus[keysIdx][comboIdx]) {
            keysStatus[keysIdx][comboIdx].loop = false;
        }
    }
    for (const [keysIdx, comboIdx] of holdPositions) {
        if (keysStatus[keysIdx] && keysStatus[keysIdx][comboIdx]) {
            keysStatus[keysIdx][comboIdx]._h = options.holdTime;
        }
    }
    /* konami code
    let stdKeys example = [
       [
          {ctrl: false, k: false}
       ],
       [
          {k: false}
       ],
       [
          {up: false},
          {up: false},
          {down: false},
          {down: false},
          {left: false},
          {right: false},
          {left: false},
          {right: false},
          {b: false, a: false}
       ]
    ] */
    if (!inputs.scopes[scope])
        addScope(rawScope);
    let bind = {
        keys: stdKeys,
        keysStatus,
        scope,
        _rawKeys: rawKeys,
        _count: 0,
        _lastFired: 0,
        fn,
        unbind: () => {
            let i = inputs.binds.indexOf(bind);
            inputs.binds.splice(i, 1);
        },
        once: once,
        loop,
        keyup: hasKeyup,
        lastPressed: -(options.comboTimeout),
        singleKeyAllowInFocus: !!options.singleKeyAllowInFocus,
    };
    inputs.binds.push(bind);
    return bind;
});
inputs.once = (function (arg1, arg2, arg3) {
    let { keys, options, fn } = analysisInput(arg1, arg2, arg3);
    options.once = true;
    return inputs(keys, options, fn);
});
inputs.keyup = (function (arg1, arg2, arg3) {
    let { keys, options, fn } = analysisInput(arg1, arg2, arg3);
    const sym = typeof options.keyup === 'string' ? options.keyup : '!';
    keys = keys.map(k => k.trim().endsWith(sym) ? k.trim() : k.trim() + sym);
    return inputs(keys, options, fn);
});
let _loopAuto = false;
function _runLoop() {
    for (const bind of inputs.binds) {
        if (!bind.loop)
            continue;
        const scope = inputs.scopes[bind.scope];
        if (!scope?.active)
            continue;
        let hasLoopTrue = false;
        let allLoopKeysHeld = true;
        for (const combo of bind.keysStatus) {
            for (const keyStatus of combo) {
                if (keyStatus.loop === true) {
                    hasLoopTrue = true;
                    for (const [k, v] of Object.entries(keyStatus)) {
                        if (k === 'loop' || k === '_h')
                            continue;
                        if (!inputs.keys[k]) {
                            allLoopKeysHeld = false;
                            break;
                        }
                    }
                    if (!allLoopKeysHeld)
                        break;
                }
            }
            if (!allLoopKeysHeld)
                break;
        }
        if (hasLoopTrue) {
            if (allLoopKeysHeld) {
                bind._count++;
                bind._lastFired = performance.now();
                bind.fn();
            }
            else {
                for (const combo of bind.keysStatus) {
                    for (const keyStatus of combo) {
                        for (const k of Object.keys(keyStatus)) {
                            if (k === '_h')
                                continue;
                            keyStatus[k] = false;
                        }
                    }
                }
            }
        }
    }
}
function _rafTick() {
    const now = performance.now();
    // 1. Hold verification — check pending timestamps every frame
    for (const bind of inputs.binds) {
        const scope = inputs.scopes[bind.scope];
        if (!scope?.active)
            continue;
        for (const combo of bind.keysStatus) {
            for (const keyStatus of combo) {
                const holdTime = keyStatus._h;
                if (typeof holdTime !== 'number')
                    continue;
                for (const [comboKey, val] of Object.entries(keyStatus)) {
                    if (comboKey === '_h' || comboKey === 'loop')
                        continue;
                    if (typeof val !== 'number')
                        continue;
                    if (inputs.keys[comboKey]) {
                        if (now - val >= holdTime) {
                            keyStatus[comboKey] = true;
                            // Check if this step's sequence is now complete
                            const realKeys = Object.keys(keyStatus).filter(kk => kk !== 'loop' && kk !== '_h');
                            const allRealKeysTrue = realKeys.every(kk => keyStatus[kk] === true);
                            if (allRealKeysTrue) {
                                let allStepsComplete = true;
                                for (const step of combo) {
                                    const stepKeys = Object.keys(step).filter(kk => kk !== 'loop' && kk !== '_h');
                                    if (!stepKeys.every(kk => step[kk] === true)) {
                                        allStepsComplete = false;
                                        break;
                                    }
                                }
                                if (allStepsComplete) {
                                    bind.keysStatus.forEach(c => {
                                        c.forEach(ks => {
                                            Object.keys(ks).forEach(comboKey2 => {
                                                if (comboKey2 === '_h')
                                                    return;
                                                ks[comboKey2] = false;
                                            });
                                        });
                                    });
                                    bind._count++;
                                    bind._lastFired = now;
                                    bind.fn();
                                    if (bind.once)
                                        bind.unbind();
                                }
                            }
                        }
                    }
                    else {
                        // Key released before hold confirmed — cancel
                        keyStatus[comboKey] = false;
                    }
                }
            }
        }
    }
    // 2. Combo timeout check
    const ct = inputs.config.comboTimeout ?? _defaults.comboTimeout;
    for (const bind of inputs.binds) {
        // if any key of this bind is still pressed, the sequence is still live — skip timeout
        let anyPressed = false;
        for (const combo of bind.keysStatus) {
            for (const keyStatus of combo) {
                for (const k of Object.keys(keyStatus)) {
                    if (k === '_h' || k === 'loop')
                        continue;
                    if (inputs.keys[k]) {
                        anyPressed = true;
                        break;
                    }
                }
                if (anyPressed)
                    break;
            }
            if (anyPressed)
                break;
        }
        if (anyPressed)
            continue;
        if (now - bind.lastPressed > ct) {
            bind.keysStatus.forEach(combo => {
                combo.forEach(keyStatus => {
                    if (keyStatus.loop === true)
                        return;
                    for (const key of Object.keys(keyStatus)) {
                        if (key === '_h')
                            continue;
                        keyStatus[key] = false;
                    }
                });
            });
        }
    }
    if (_loopAuto)
        _runLoop();
    requestAnimationFrame(_rafTick);
}
inputs.loop = function (arg1, arg2, arg3) {
    // auto-loop: inputs.loop(true) / inputs.loop(false)
    if (typeof arg1 === 'boolean') {
        _loopAuto = arg1;
        return;
    }
    // manual per-frame: inputs.loop()
    if (arg1 === undefined) {
        _runLoop();
        return;
    }
    // bind: inputs.loop('a~', 'game', fn) or inputs('a~', ...)
    let { keys, options, fn } = analysisInput(arg1, arg2, arg3);
    keys = keys.map(k => {
        const t = k.trim();
        if (typeof options.loop === 'string') {
            if (!t.endsWith(options.loop))
                return t + options.loop;
        }
        return t;
    });
    return inputs(keys, options, fn);
};
inputs.unbind = function (arg1, arg2) {
    // ()                                       => unbind everything
    // ('*')                                    => unbind everything
    // ('*', 'system')                          => unbind everything under scope [system]
    // ('a s d f')                              => unbind 'a s d f' under all scopes
    // ('a s d f', '*')                         => unbind 'a s d f' under all scopes
    // ('a s d f', 'system')                    => unbind 'a s d f' under scope [system]
    // ('a s d f, ctrl+k', '*')                 => unbind 'a s d f' and 'control + k' under all scopes
    // ('a s d f, ctrl+k', 'system')            => unbind 'a s d f' and 'control + k' scope [system]
    // (bind1)                                  => unbind bind1
    // ([bind1, bind2, bind3])                  => unbind bind1, bind2, bind3
    let { scopes } = inputs;
    arg1 ??= '*';
    arg2 ??= '*';
    // (bind1)                       => unbind bind1
    // ([bind1, bind2, bind3])       => unbind bind1, bind2, bind3
    if (typeof arg1 == 'string') {
        arg1 = [arg1];
    }
    else if (!Array.isArray(arg1)) {
        arg1 = [arg1];
    }
    let isStringArray = arg1.some((e) => typeof e === 'string');
    let isBindArray = !isStringArray;
    if (isBindArray) {
        let binds = arg1;
        binds.forEach(binds => binds.unbind());
        return;
    }
    // get keys and scopes
    let { keys, options } = analysisInput(arg1, arg2);
    keys = standardizeKeys(keys, options).map(key => JSON.stringify(key));
    let unbindKeys = keys;
    let { scope: scopeName } = options;
    scopeName = resolveScopeName(scopeName);
    let scope = inputs.scopes[scopeName];
    if (!scope)
        return;
    let bindsToUnbind = new BindArray();
    scope.binds.forEach((bind) => {
        const scopeBind = bind.scope;
        let scopeGood = false;
        if (scopeName == '*')
            scopeGood = true;
        // if (scopeName == scopeBind) scopeGood = true;
        if (scopeName != '*' && scopeName != scopeBind)
            return;
        let bindKeys = new Set(bind.keys.map(key => JSON.stringify(key)));
        unbindKeys.forEach(unbindKey => {
            bindKeys.delete(unbindKey);
        });
        if (!bindKeys.size || unbindKeys.includes(`[["wildcard"]]`)) {
            bindsToUnbind.push(bind);
            return;
        }
        keys = [...bindKeys];
        let stdKeys = keys.map(key => JSON.parse(key));
        let keysStatus = keysToStatus(stdKeys);
        bind.keys = stdKeys;
        bind.keysStatus = keysStatus;
    });
    bindsToUnbind.unbind();
    // for (let i = 0; i < scopes.length; i++) {
    //    let scopeName = scopes[i];
    //    let scope = inputs.scopes[scopeName];
    //    if (!scope) continue;
    //    scope.binds.forEach(bind => {
    //          // let stdKey = JSON.stringify(stdKeys[j]);
    //          // let wildcard = JSON.stringify([['wildcard']])
    //          // let bindKey = JSON.stringify(bind.keys);
    //          // let isWildCard = stdKey === wildcard;
    //          // let isBindKey = stdKey === bindKey;
    //          // if (isWildCard || isBindKey) bind.unbind()
    //    })
    // }
};
inputs.binds = [];
inputs.keys = {};
inputs.scopes = {};
const _defaults = {
    scope: 'default',
    split: ',',
    modify: '+',
    wildcard: '*',
    combo: ' ',
    once: false,
    loop: '>',
    hold: '~',
    keyup: '!',
    holdTime: 500,
    comboTimeout: 300,
    singleKeyAllowInFocus: false,
};
Object.defineProperty(inputs, 'default', {
    get() {
        return new Proxy(_defaults, {
            set(_t, prop) { console.warn(`inputs.default is read-only. Use inputs.config instead to override "${String(prop)}".`); return true; }
        });
    },
    set() { console.warn('inputs.default is read-only and cannot be replaced.'); }
});
inputs.config = {};
const elementScopeNames = new WeakMap();
let _elementScopeSeq = 0;
function isElement(v) {
    return typeof Element !== 'undefined' && v instanceof Element;
}
function resolveScopeName(scope) {
    if (typeof scope == 'string')
        return scope;
    let name = elementScopeNames.get(scope);
    if (!name) {
        name = '__element_' + (++_elementScopeSeq);
        elementScopeNames.set(scope, name);
    }
    return name;
}
function scopeContains(el) {
    for (const scope of Object.values(inputs.scopes)) {
        if (scope.element && scope.element.contains(el))
            return true;
    }
    return false;
}
let _inited = false;
function init() {
    if (_inited)
        return;
    _inited = true;
    document.addEventListener('keydown', onkey);
    document.addEventListener('keyup', onkeyup);
    document.addEventListener('mousemove', onmousemove);
    document.addEventListener('mousedown', onmouse);
    document.addEventListener('mouseup', onmouseup);
    document.addEventListener('touchstart', ontouch);
    document.addEventListener('wheel', onwheel);
    window.addEventListener('blur', () => inputs.keys = {});
    addScope('*');
    addScope(inputs.default.scope);
    requestAnimationFrame(_rafTick);
}
inputs.init = init;
function splitAndTrim(value, split) {
    split ??= inputs.default.split;
    if (typeof value == 'string')
        value = [value];
    let result = value
        .map(v => v.split(split))
        .flat()
        .map(v => v.trim());
    return result;
}
function standardizeKey(key) {
    return key
        .toLowerCase()
        .replaceAll('ctrl', 'control')
        .replaceAll(/\besc\b/g, 'escape')
        .trim();
}
function suffixLength(key, suffix) {
    if (typeof suffix === 'string') {
        if (key.endsWith(suffix) && key.length > suffix.length)
            return suffix.length;
        return 0;
    }
    const m = key.match(suffix);
    if (m && m.index != null && m.index + m[0].length === key.length)
        return m[0].length;
    return 0;
}
function stripSuffix(key, loop, hold, keyup) {
    let r = key;
    const loopLen = suffixLength(r, loop);
    if (loopLen > 0)
        r = r.slice(0, -loopLen);
    const holdLen = suffixLength(r, hold);
    if (holdLen > 0)
        r = r.slice(0, -holdLen);
    const keyupLen = suffixLength(r, keyup);
    if (keyupLen > 0)
        r = r.slice(0, -keyupLen);
    return r;
}
function standardizeKeys(keys, options) {
    options ??= inputs.default;
    options = { ...inputs.default, ...options };
    let { combo, modify, wildcard } = options;
    let stdKeys = keys.map(key => {
        if (combo == ' ')
            combo = RegExp(`(?<!\\${modify}) (?!\\${modify})`);
        const result = key
            .replaceAll(wildcard, 'wildcard')
            .split(combo)
            .filter(e => e != '')
            .map(e => e.trim())
            .map((key) => key
            .split(modify)
            .filter(e => e != '')
            .map(e => e.trim())
            .map(e => standardizeKey(e))
            .map(e => stripSuffix(e, options.loop, options.hold, options.keyup)));
        return result;
    });
    return stdKeys;
}
function keysToStatus(stdKeys) {
    let status = stdKeys.map(stdKey => {
        return stdKey.map(keys => {
            let result = {};
            keys.forEach(key => { result[key] = false; });
            return result;
        });
    });
    return status;
}
function analysisInput(first, second, third) {
    let keys;
    let fn;
    let userOpts = {};
    if (typeof first == 'string') {
        keys = [first];
    }
    else {
        keys = first;
    }
    if (typeof second == 'function') {
        fn = second;
    }
    else {
        fn = third ?? (() => { });
    }
    ;
    if (typeof second == 'string') {
        userOpts = { scope: second };
    }
    else if (isElement(second)) {
        userOpts = { scope: second };
    }
    else if (typeof second == 'object') {
        userOpts = second;
    }
    let options = { ...inputs.default, ...inputs.config, ...userOpts };
    keys = splitAndTrim(keys, options.split);
    return { keys, options, fn };
}
function isFocusBlocked(ev, key) {
    if (inputs.config.singleKeyAllowInFocus)
        return false;
    const element = ev.target;
    const { tagName } = element;
    const isFocusableInput = tagName === 'INPUT' || tagName === 'TEXTAREA' || (element.contentEditable === 'true');
    const isSinglePrintableKey = key.length === 1 && /^[a-z0-9.,!]$/i.test(key);
    const hasModifier = ev.ctrlKey || ev.shiftKey || ev.altKey;
    return isFocusableInput && isSinglePrintableKey && !hasModifier;
}
function onkey(ev) {
    let key = ev.key.toLowerCase()
        .replace('arrow', '')
        .replace(/^\ $/, 'space')
        .replace('altgraph', 'alt');
    let code = ev.code.toLowerCase();
    let codeToKey = {
        "backquote": "`",
        "digit1": "1",
        "digit2": "2",
        "digit3": "3",
        "digit4": "4",
        "digit5": "5",
        "digit6": "6",
        "digit7": "7",
        "digit8": "8",
        "digit9": "9",
        "digit0": "0",
        "minus": "-",
        "equal": "=",
        "bracketleft": "[",
        "bracketright": "]",
        "semicolon": ";",
        "quote": "'",
        "backslash": "\\",
        "comma": ",",
        "period": ".",
        "slash": "/",
        "intlbackslash": "\\"
    };
    let shiftKey = ev.shiftKey;
    let noShiftKey = codeToKey[code];
    let isModifyKey = (key + 'right' == code || key + 'left' == code);
    let isNumKey = ('digit' + key == code || 'numpad' + key == code);
    let isShiftKey = shiftKey && noShiftKey;
    let isSpecialKey = isModifyKey || isNumKey || isShiftKey;
    if (isSpecialKey) {
        inputs.keys[code] = true;
    }
    if (isShiftKey && code.match('digit')) {
        let num = code.replace('digit', '');
        inputs.keys[num] = true;
    }
    inputs.keys[key] = true;
    const element = ev.target;
    const { tagName } = element;
    const { f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12, tab } = inputs.keys;
    const { ctrlKey, altKey } = ev;
    const specialKeyPressed = ctrlKey || altKey || tab || f1 || f2 || f3 || f4 || f5 || f6 || f7 || f8 || f9 || f10 || f11 || f12;
    let run = false;
    const inElementScope = scopeContains(element);
    if (inElementScope)
        run = true;
    if (tagName === 'INPUT' && specialKeyPressed)
        run = true;
    if (tagName !== 'INPUT')
        run = true;
    // A single printable key typed while an input is focused: skip binds unless
    // they opt in via singleKeyAllowInFocus (or the global config is enabled).
    const focusBlocked = isFocusBlocked(ev, key);
    if (run || focusBlocked) {
        oninput(ev, key, code, false, focusBlocked);
    }
}
function oninput(ev, key, code, up = false, focusBlocked = false) {
    let { binds, scopes } = inputs;
    for (let i = 0; i < binds.length; i++) {
        let bind = binds[i];
        if (up !== bind.keyup)
            continue;
        if (focusBlocked && !bind.singleKeyAllowInFocus)
            continue;
        const { keysStatus, once, fn, lastPressed, unbind, scope: scopeName } = bind;
        let scope = inputs.scopes[scopeName];
        if (!scope?.active)
            continue;
        if (scope.element) {
            const target = ev.target;
            if (!target || !scope.element.contains(target))
                continue;
        }
        let comboComplete = false;
        let keyAlias = scope.keys[key] ?? key;
        let codeAlias;
        if (code)
            codeAlias = scope.keys[code] ?? code;
        let scopeKeys = Object.keys(scope.keys);
        let withinScopeKeys = false;
        ;
        if (scopeKeys.length === 0)
            withinScopeKeys = true;
        if (scopeKeys.includes(key))
            withinScopeKeys = true;
        if (code && scopeKeys.includes(code))
            withinScopeKeys = true;
        if (!withinScopeKeys)
            continue;
        let now = performance.now();
        bind.lastPressed = now;
        for (let k = 0; k < keysStatus.length; k++) {
            let combo = keysStatus[k];
            let pressUsed = false; // one step per keypress within a combo
            for (let i = 0; i < combo.length; i++) {
                let keyStatus = combo[i];
                let allAlreadyTrue = true;
                let matchedKey = false;
                for (const [comboKey, status] of Object.entries(keyStatus)) {
                    if (comboKey === 'loop' || comboKey === '_h')
                        continue;
                    if (status === true)
                        continue; // confirmed pressed
                    if (typeof status === 'number') {
                        // hold pending - acknowledge match if this is the pressed key
                        if ([key, keyAlias, codeAlias, 'wildcard'].includes(comboKey))
                            matchedKey = true;
                        continue;
                    }
                    // status is false
                    allAlreadyTrue = false;
                    if (!pressUsed && [key, keyAlias, codeAlias, 'wildcard'].includes(comboKey)) {
                        if ('_h' in keyStatus) {
                            keyStatus[comboKey] = performance.now(); // store timestamp for hold
                        }
                        else {
                            keyStatus[comboKey] = true;
                        }
                        matchedKey = true;
                        pressUsed = true;
                    }
                }
                if (!matchedKey && !allAlreadyTrue)
                    break;
                if (!matchedKey && allAlreadyTrue)
                    continue;
                const realKeys = Object.keys(keyStatus).filter(k => k !== 'loop' && k !== '_h');
                const allRealKeysTrue = realKeys.every(k => keyStatus[k] === true);
                if ('loop' in keyStatus && !keyStatus.loop && allRealKeysTrue) {
                    keyStatus.loop = true;
                }
                if (!allRealKeysTrue)
                    break;
                if (combo.length == i + 1)
                    comboComplete = true;
            }
            if (comboComplete)
                break;
        }
        if (comboComplete) {
            const hasLoopTrue = keysStatus.some(combo => combo.some(ks => ks.loop === true));
            if (!hasLoopTrue) {
                bind.keysStatus.forEach(combo => {
                    combo.forEach(ks => {
                        Object.keys(ks).forEach((comboKey) => {
                            if (comboKey === '_h')
                                return;
                            ks[comboKey] = false;
                        });
                    });
                });
                bind._count++;
                bind._lastFired = now;
                fn();
                if (once)
                    unbind();
            }
        }
    }
}
function onkeyup(ev) {
    ev.preventDefault();
    let key = ev.key.toLowerCase()
        .replace('arrow', '')
        .replace(/^\ $/, 'space')
        .replace('altgraph', 'alt');
    let code = ev.code.toLowerCase();
    let codeToKey = {
        "backquote": "`",
        "digit1": "1",
        "digit2": "2",
        "digit3": "3",
        "digit4": "4",
        "digit5": "5",
        "digit6": "6",
        "digit7": "7",
        "digit8": "8",
        "digit9": "9",
        "digit0": "0",
        "minus": "-",
        "equal": "=",
        "bracketleft": "[",
        "bracketright": "]",
        "semicolon": ";",
        "quote": "'",
        "backslash": "\\",
        "comma": ",",
        "period": ".",
        "slash": "/",
        "intlbackslash": "\\"
    };
    let shiftKey = ev.shiftKey;
    let noShiftKey = codeToKey[code];
    let isModifyKey = (key + 'right' == code || key + 'left' == code);
    let isNumKey = ('digit' + key == code || 'numpad' + key == code);
    let isShiftKey = shiftKey && noShiftKey;
    let isSpecialKey = isModifyKey || isNumKey || isShiftKey;
    if (isSpecialKey) {
        delete inputs.keys[code];
        let a, b;
        if (isModifyKey) {
            a = key + 'right';
            b = key + 'left';
        }
        if (isNumKey) {
            a = 'digit' + key;
            b = 'numpad' + key;
        }
        if (isShiftKey && code.match('digit')) {
            let num = code.replace('digit', '');
            delete inputs.keys[num];
        }
        if (!inputs.keys[a] && !inputs.keys[b])
            delete inputs.keys[key];
    }
    else {
        delete inputs.keys[key];
    }
    if (key == 'shift') {
        let keys = `~!@#$%^&*()_+{}:"|<>?`;
        for (let i = 0; i < keys.length; i++) {
            delete inputs.keys[keys[i]];
        }
        delete inputs.keys.shift;
        delete inputs.keys.shiftright;
        delete inputs.keys.shiftleft;
    }
    oninput(ev, key, code, true, isFocusBlocked(ev, key));
}
function onwheel(ev) {
    let key = 'wheel' + (ev.deltaY < 0 ? 'up' : 'down');
    inputs.keys[key] = true;
    setTimeout(() => delete inputs.keys[key], inputs.config.comboTimeout ?? _defaults.comboTimeout);
    oninput(ev, key);
}
function onmousemove(ev) {
    let { mouse } = inputs;
    let { offsetX, offsetY, clientX, clientY, pageX, pageY, screenX, screenY } = ev;
    mouse.offsetX = offsetX;
    mouse.offsetY = offsetY;
    mouse.clientX = clientX;
    mouse.clientY = clientY;
    mouse.pageX = pageX;
    mouse.pageY = pageY;
    mouse.screenX = screenX;
    mouse.screenY = screenY;
}
function onmouse(ev) {
    if (inputs.touch)
        return;
    inputs.touch = false;
    inputs.mouses = ev.buttons;
    let buttonmap = ['left', 'wheel', 'right', 'back', 'forward'];
    let key = 'mouse' + buttonmap[ev.button];
    inputs.keys[key] = true;
    oninput(ev, key);
}
function onmouseup(ev) {
    inputs.mouses = ev.buttons;
    let buttonmap = ['left', 'wheel', 'right', 'back', 'forward'];
    let key = 'mouse' + buttonmap[ev.button];
    delete inputs.keys[key];
}
function ontouch(ev) {
    inputs.touch = true;
}
inputs.mouse = {
    get left() { return Boolean(inputs.mouses & 1); },
    get right() { return Boolean(inputs.mouses & 2); },
    get wheel() { return Boolean(inputs.mouses & 4); },
    get back() { return Boolean(inputs.mouses & 8); },
    get forward() { return Boolean(inputs.mouses & 16); },
    get x() { return inputs.mouse.clientX; },
    get y() { return inputs.mouse.clientY; },
    clientX: null,
    clientY: null,
    offsetX: null,
    offsetY: null,
    pageX: null,
    pageY: null,
    screenX: null,
    screenY: null,
};
/**
 *
 * @param scopeNames
 * @param keys keyMap in the format of {run: 'shift', atk: 'z', def: 'x', jmp: 'c'}
 * @param split
 */
const addScope = function (scopeNames, keys, split) {
    inputs.init();
    keys ??= {};
    split ??= inputs.default.split;
    if (!Array.isArray(scopeNames))
        scopeNames = [scopeNames];
    scopeNames.forEach(raw => {
        const element = isElement(raw) ? raw : undefined;
        const scopeName = typeof raw == 'string' ? raw : resolveScopeName(raw);
        // if (scopeName == '*') return;
        _defaults.scope = scopeName;
        const scope = inputs.scopes[scopeName] ??= {
            active: true,
            get binds() {
                if (scopeName == '*')
                    return inputs.binds;
                return inputs.binds.filter(bind => {
                    return bind.scope == scopeName;
                });
            },
            unbind: () => {
                scope.binds.forEach(bind => bind.unbind());
            },
            keys: {},
            element,
        };
        if (element)
            scope.element = element;
        if (typeof keys == 'string')
            keys = [keys];
        if (Array.isArray(keys)) {
            keys = splitAndTrim(keys, split);
            keys.forEach(key => {
                key = standardizeKey(key);
                scope.keys[key] = key;
            });
            return;
        }
        for (let [aliasValue, systemKey] of Object.entries(keys)) {
            systemKey = standardizeKey(systemKey);
            scope.keys[systemKey] = aliasValue;
        }
    });
};
inputs.addScope = addScope;
function normalizeScopes(args) {
    let scopes = args.flat(2);
    if (scopes.length === 1 && typeof scopes[0] == 'string')
        scopes = splitAndTrim(scopes[0]);
    return scopes;
}
inputs.removeScope = function () {
    normalizeScopes(Array.from(arguments)).forEach(raw => {
        const name = typeof raw == 'string' ? raw : resolveScopeName(raw);
        const scope = inputs.scopes[name];
        if (!scope)
            return;
        scope.binds.forEach(bind => bind.unbind());
        delete inputs.scopes[name];
        if (isElement(raw))
            elementScopeNames.delete(raw);
    });
};
inputs.scopeOn = function () {
    normalizeScopes(Array.from(arguments)).forEach(raw => {
        const name = typeof raw == 'string' ? raw : resolveScopeName(raw);
        if (!inputs.scopes[name])
            addScope(raw);
        inputs.scopes[name].active = true;
    });
};
inputs.scopeOff = function () {
    normalizeScopes(Array.from(arguments)).forEach(raw => {
        const name = typeof raw == 'string' ? raw : resolveScopeName(raw);
        if (!inputs.scopes[name])
            addScope(raw);
        inputs.scopes[name].active = false;
    });
};
inputs.scopeToggle = function () {
    normalizeScopes(Array.from(arguments)).forEach(raw => {
        const name = typeof raw == 'string' ? raw : resolveScopeName(raw);
        let scope = inputs.scopes[name];
        if (!scope) {
            addScope(raw);
            scope = inputs.scopes[name];
        }
        scope.active = !scope.active;
    });
};
Object.defineProperties(inputs, {
    activeScopes: {
        get: function () {
            let actives = {};
            for (const [scopeName, scope] of Object.entries(inputs.scopes)) {
                if (scope.active === true)
                    actives[scopeName] = scope;
            }
            return actives;
        }
    },
    activeScopeNames: {
        get: () => Object.keys(inputs.activeScopes)
    },
    scopeNames: {
        get: () => Object.keys(inputs.scopes)
    }
});
export default inputs;
//# sourceMappingURL=inputs.js.map