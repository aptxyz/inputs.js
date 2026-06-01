## inputs.js

之前找遍了市面上的 keyboard library，总是感觉差一点，bind events 的时候不能用多个 scope，手动写了一个。好多年前了，也不知道新的 library 能不能实现。

## 安装

```ts
import inputs from 'inputs.js'
```

或直接在浏览器中使用 `<script>` 标签引入。

## 核心概念

### Scope（作用域）

inputs.js 最大的特点就是 **多 scope 支持**。你可以将不同的快捷键绑定到不同的作用域下，按需激活/停用。

```ts
// 绑定快捷键到特定作用域
inputs('ctrl+s', 'editor', saveFile);
inputs('ctrl+s', 'global', saveAll);

// 切换作用域
inputs.scopeOn('editor');   // 激活 editor 作用域
inputs.scopeOff('editor');  // 停用 editor 作用域
inputs.scopeToggle('editor'); // 切换
```

只有 **active** 的作用域下的绑定才会触发。作用域之间互不干扰。

### Key 格式

inputs.js 支持多种按键表达方式：

```ts
// 单个按键
inputs('f5', 'system', reload);

// 多个按键（逗号分隔）
inputs('r, ctrl+r', 'system', reload);

// 组合键（加号连接）
inputs('ctrl+shift+z', 'editor', redo);

// 按键序列（空格分隔）
inputs('up up down down left right left right b a', 'game', konamiCode);

// 数组格式
inputs(['r', ['ctrl+r'], 'f5'], 'system', reload);

// 通配符
inputs('*', 'system', () => console.log('any key'));

// 鼠标事件
inputs('mouseleft', 'game', shoot);
inputs('mouseright', 'game', aim);
inputs('wheelup', 'ui', scrollUp);
inputs('wheeldown', 'ui', scrollDown);
inputs('mouseback', 'app', goBack);
inputs('mouseforward', 'app', goForward);
```

### Hold（长按蓄力）

在按键后面加上 `~` 后缀，蓄力指定时间后触发一次：

```ts
inputs('a~', 'game', chargeAttack);
inputs('space~', 'game', chargeJump);
```

蓄力时间默认 500ms，可通过 `holdTime` 选项调整：

```ts
inputs('a~', { holdTime: 1000 }, chargeAttack);
```

### Repeat（长按重复）

在按键后面加上 `~~` 后缀，长按时会持续每帧触发：

```ts
inputs('a~~', 'game', moveLeft);
inputs('space~~', 'game', jump);

// 或者用 inputs.loop() 更明确
inputs.loop('a', 'game', moveLeft);
```

全局自动循环模式（自动每帧检测长按键）：

```ts
inputs.loop(true);  // 开启全局 auto-loop
inputs.loop(false); // 关闭
```

手动每帧检测：

```ts
// 在游戏循环中调用
function gameLoop() {
  inputs.loop(); // 检测所有 loop 绑定并触发
  requestAnimationFrame(gameLoop);
}
```

## API

### `inputs(keys, scope?, fn?)`

绑定快捷键。核心函数。

```ts
// 方式 1: (keys, scope, fn)
inputs('f5', 'system', reload);

// 方式 2: (keys, options, fn)
inputs('ctrl+s', { scope: 'editor', once: true }, save);

// 方式 3: (keys, fn) - 使用 default scope
inputs('space', jump);
```

**Options:**

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `scope` | `string` | `'default'` | 作用域名 |
| `split` | `string \| RegExp` | `','` | 多键分隔符 |
| `modify` | `string \| RegExp` | `'+'` | 修饰键连接符 |
| `combo` | `string \| RegExp` | `' '` | 连击序列分隔符 |
| `wildcard` | `string \| RegExp` | `'*'` | 通配符 |
| `once` | `boolean` | `false` | 是否只触发一次 |
| `loop` | `string \| RegExp` | `'~~'` | 长按重复后缀 |
| `hold` | `string \| RegExp` | `'~'` | 长按蓄力后缀 |
| `holdTime` | `number` | `500` | 蓄力时间(ms) |
| `comboTimeout` | `number` | `300` | 连击超时时间(ms) |

### `inputs.once(keys, scope?, fn?)`

只触发一次，触发后自动解绑。

```ts
inputs.once('enter', 'dialog', confirm);
// 等价于
inputs('enter', { scope: 'dialog', once: true }, confirm);
```

### `inputs.loop()`

三种用法：

```ts
// 1. 绑定长按重复
inputs.loop('a', 'game', moveLeft);

// 2. 开关全局 auto-loop（requestAnimationFrame 驱动）
inputs.loop(true);
inputs.loop(false);

// 3. 手动触发单帧检测
function update() {
  inputs.loop();
  requestAnimationFrame(update);
}
```

### `inputs.unbind(keys?, scope?)`

解绑快捷键。多种用法：

```ts
// 解绑所有
inputs.unbind();

// 解绑特定 scope 下的所有绑定
inputs.unbind('*', 'system');

// 解绑特定快捷键（所有 scope）
inputs.unbind('a s d f');

// 解绑特定快捷键（指定 scope）
inputs.unbind('a s d f, ctrl+k', 'system');

// 通过 Bind 对象解绑
const bind = inputs('f5', 'system', reload);
bind.unbind();

// 批量解绑
inputs.unbind([bind1, bind2]);
```

### Scope 管理

```ts
// 添加作用域（可选附带按键别名映射）
inputs.addScope('game');
inputs.addScope('game', { run: 'shift', jump: 'space' });

// 带别名映射后，可以在绑定时使用别名
inputs('run', 'game', sprint);     // 等同 shift
inputs('jump', 'game', doJump);   // 等同 space

// 移除作用域
inputs.removeScope('game');

// 激活 / 停用 / 切换
inputs.scopeOn('editor');
inputs.scopeOff('editor');
inputs.scopeToggle('editor');

// 批量操作
inputs.scopeOn('editor, terminal');
inputs.scopeOff('editor, terminal');
```

### `inputs.config`

全局配置，可以覆盖默认值。

```ts
// 修改全局分隔符
inputs.config.split = ';';
inputs.config.modify = '-';

// 修改连击超时
inputs.config.comboTimeout = 500;
```

> `inputs.default` 是只读的，修改不会生效。请使用 `inputs.config`。

## 属性

| 属性 | 类型 | 说明 |
|------|------|------|
| `inputs.keys` | `Record<string, boolean>` | 当前按下的所有键 |
| `inputs.scopes` | `Record<string, ScopeClass>` | 所有作用域 |
| `inputs.activeScopes` | `Record<string, ScopeClass>` | 当前激活的作用域 |
| `inputs.scopeNames` | `string[]` | 所有作用域名列表 |
| `inputs.activeScopeNames` | `string[]` | 当前激活的作用域名列表 |
| `inputs.binds` | `Bind[]` | 所有绑定 |
| `inputs.touch` | `boolean` | 是否处于触摸模式 |
| `inputs.mouses` | `number` | 鼠标当前按钮状态的 bitmask |
| `inputs.mouse` | `MouseState` | 鼠标状态（按钮、位置等） |

### `inputs.mouse`

```ts
inputs.mouse.left      // 左键是否按住
inputs.mouse.right     // 右键是否按住
inputs.mouse.wheel     // 中键是否按住
inputs.mouse.back      // 后退键是否按住
inputs.mouse.forward   // 前进键是否按住
inputs.mouse.x         // 鼠标 clientX (别名)
inputs.mouse.y         // 鼠标 clientY (别名)
inputs.mouse.clientX   // 鼠标 clientX
inputs.mouse.clientY   // 鼠标 clientY
inputs.mouse.offsetX   // 鼠标 offsetX
inputs.mouse.offsetY   // 鼠标 offsetY
inputs.mouse.pageX     // 鼠标 pageX
inputs.mouse.pageY     // 鼠标 pageY
inputs.mouse.screenX   // 鼠标 screenX
inputs.mouse.screenY   // 鼠标 screenY
```

## 完整示例

### 编辑器快捷键

```ts
inputs.init();

// 全局快捷键
inputs('ctrl+s', 'global', () => saveAll());
inputs('ctrl+shift+p', 'global', () => openCommandPalette());

// 编辑器作用域快捷键
inputs.scopeOn('editor');
inputs('ctrl+s', 'editor', () => saveFile());
inputs('ctrl+z', 'editor', undo);
inputs('ctrl+shift+z', 'editor', redo);
inputs('ctrl+f', 'editor', find);
inputs('ctrl+d', 'editor', duplicateLine);

// 终端作用域快捷键
inputs('ctrl+c', 'terminal', copy);
inputs('ctrl+v', 'terminal', paste);

// 切换作用域
inputs.scopeOff('editor');
inputs.scopeOn('terminal');
```

### 游戏快捷键

```ts
inputs.loop(true); // 开启全局 auto-loop

inputs.addScope('game', {
  run: 'shift',
  jump: 'space',
  attack: 'z',
  defend: 'x'
});

inputs.loop('w', 'game', () => move(0, -1));
inputs.loop('a', 'game', () => move(-1, 0));
inputs.loop('s', 'game', () => move(0, 1));
inputs.loop('d', 'game', () => move(1, 0));
inputs('run', 'game', sprint);
inputs('jump', 'game', doJump);
inputs('attack', 'game', attack);
inputs('mouseleft', 'game', shoot);

// 暂停时停用游戏作用域
inputs('escape', 'game', () => inputs.scopeOff('game'));
```

### Konami Code

```ts
inputs('up up down down left right left right b a', 'global', () => {
  console.log('Konami Code activated! 🎮');
});
```

注意：按键序列（连击）有 300ms 的超时，每个键需要在超时时间内按下，也可以通过 `comboTimeout` 调整。

## 浏览器支持

inputs.js 依赖 `document.addEventListener`、`requestAnimationFrame`、`performance.now()` 等标准 DOM API，支持所有现代浏览器。

## License

MIT

