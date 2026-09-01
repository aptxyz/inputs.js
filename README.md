# inputs.js

keyboard / mouse event library for TypeScript / JavaScript。

多 scope、序列连击、长按蓄力、长按重复，覆盖游戏和工具场景的所有按键需求。

## 安装

```sh
npm install inputs.js
```

```ts
import inputs from 'inputs.js'
```

或浏览器 CDN：

```html
<script type="module">
  import inputs from 'https://unpkg.com/inputs.js/dist/inputs.js'
</script>
```

## 快速开始

```ts
inputs.init()

inputs('ctrl+s', () => console.log('save'))
inputs('ctrl+z', 'editor', undo)
inputs('space', 'game', jump)
```

第二个参数可以是 scope 名称、options 对象、或直接传函数。

## 核心概念

### Scope（作用域）

不同场景的快捷键隔离到不同 scope，按需激活/停用，互不干扰。

```ts
inputs('ctrl+s', 'editor', saveFile)
inputs('ctrl+s', 'global', saveAll)

inputs.scopeOn('editor')
inputs.scopeOff('editor')
inputs.scopeToggle('editor')
```

只有 **active** 的 scope 下的绑定才会触发。

### Element Scope（元素作用域）

`scope` 也可以是 DOM 元素，此时绑定只在**事件目标是该元素（或其子元素）**时触发：

```ts
const inputBox = document.getElementById('input-box')

// 焦点在 inputBox 内时，按 Enter 触发
inputs('enter', inputBox, submit)

// 等价写法
inputs('enter', { scope: inputBox }, submit)
```

元素 scope 同样支持 `scopeOn` / `scopeOff` / `scopeToggle`：

```ts
inputs.scopeOn(inputBox)        // 启用 inputBox 的绑定
inputs.scopeOff(inputBox)       // 停用 inputBox 的绑定（此时在 inputBox 内按 Enter 也不会触发）
inputs.scopeToggle(inputBox)    // 切换
```

- **on**：焦点在 `inputBox` 内时 `enter` 生效；焦点在其他元素（`otherInputBox`）时略过
- **off**：`inputBox` 与 `otherInputBox` 上的 enter 均跳过

同一元素多次绑定会共享同一个 scope。

### Key 格式

```ts
// 单个按键
inputs('f5', reload)

// 逗号分隔多个按键
inputs('r, ctrl+r', reload)

// 加号组合键（修饰键）
inputs('ctrl+shift+z', redo)

// 空格序列连击
inputs('up up down down left right', konamiCode)

// 数组
inputs(['r', ['ctrl+r'], 'f5'], reload)

// 通配符（任意按键）
inputs('*', () => console.log('any key'))

// 长按蓄力（hold，默认 ~ 后缀）
inputs('a~', chargeAttack)

// 长按重复（loop，默认 > 后缀）
inputs('a>', moveLeft)

// 松开触发（keyup，默认 ! 后缀）
inputs('a!', stopMove)
inputs('ctrl!', () => console.log('ctrl released'))

// 鼠标
inputs('mouseleft', shoot)
inputs('mouseright', aim)
inputs('wheelup', scrollUp)
inputs('wheeldown', scrollDown)
inputs('mouseback', goBack)
inputs('mouseforward', goForward)
```

### Hold（长按蓄力）

按键后持续按住，到达 `holdTime` 后触发一次：

```ts
// 按住 a 持续 0.5 秒后触发
inputs('a~', chargeAttack)

// 自定义蓄力时间
inputs('b~', { holdTime: 1000 }, chargeJump)
```

- 未到达蓄力时间就松手 → 取消，不触发
- 可配合修改键：`ctrl+a~`
- 默认 `holdTime: 500`

### Loop（长按重复）

按键后每帧持续触发：

```ts
// 按住 a 每帧触发
inputs('a>', moveLeft)

// 使用 inputs.loop() 更明确（自动追加 > 后缀）
inputs.loop('a', moveLeft)
```

**全局自动模式**（推荐游戏用）：

```ts
inputs.loop(true)   // 开启（rAF 驱动，自动每帧检测）
inputs.loop(false)  // 关闭
```

**手动每帧检测**（你自己的游戏循环）：

```ts
function gameLoop() {
  inputs.loop()
  requestAnimationFrame(gameLoop)
}
```

### Keyup（松开触发）

按键**松开**时触发，默认 `!` 后缀：

```ts
// 松开 a 时触发
inputs('a!', stopMove)

// 松开 ctrl
inputs('ctrl!', () => console.log('ctrl released'))

// 使用 inputs.keyup() 更明确（自动追加 ! 后缀）
inputs.keyup('ctrl', resetCamera)
inputs.keyup('ctrl', 'game', resetCamera)
```

- 松开修饰键、普通键均可
- 可与 `once`、scope 等组合使用
- 默认 `keyup: '!'`，可通过 `inputs.config.keyup` 修改

### ComboTimeout（连击超时）

序列连击（空格分隔）需要每个按键在 `comboTimeout` 内按下，默认 `300ms`：

```ts
// 需要在 300ms 内按完 up up down down left right
inputs('up up down down left right', konamiCode)

// 修改超时
inputs.config.comboTimeout = 2000
```

### ComboTimeout（组合键超时）

序列连击每个键需要在 comboTimeout 内（默认 300ms）按下，超时从头开始。

```ts
inputs.config.comboTimeout = 500 // 改慢一点
```

### singleKeyAllowInFocus（输入框聚焦）

默认情况下，焦点位于 `input` / `textarea` / `contenteditable` 等可编辑元素时，单个可打印键（如 `a`）不会触发任何绑定，避免和打字冲突：

```ts
inputs('a', () => console.log('a'))
// 输入框聚焦时按 a → 不触发

inputs('a', { singleKeyAllowInFocus: true }, () => console.log('a'))
// 输入框聚焦时按 a → 触发；其它绑定仍被屏蔽
```

也可以全局开启，让**所有**绑定在输入框聚焦时都响应单个可打印键：

```ts
inputs.config.singleKeyAllowInFocus = true
```

## API

### `inputs(keys, scope?, fn?)`

核心绑定函数。

```ts
// 方式 1：(keys, scope, fn)
inputs('f5', 'system', reload)

// 方式 2：(keys, options, fn)
inputs('ctrl+s', { scope: 'editor', once: true }, save)

// 方式 3：(keys, fn) — 使用 default scope
inputs('space', jump)
```

**Options：**

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `scope` | `string \| Element` | `'default'` | 作用域（字符串名或 DOM 元素） |
| `split` | `string \| RegExp` | `','` | 多键分隔符 |
| `modify` | `string \| RegExp` | `'+'` | 修饰键连接符 |
| `combo` | `string \| RegExp` | `' '` | 连击序列分隔符 |
| `wildcard` | `string \| RegExp` | `'*'` | 通配符 |
| `once` | `boolean` | `false` | 只触发一次 |
| `loop` | `string \| RegExp` | `'>'` | 长按重复后缀 |
| `hold` | `string \| RegExp` | `'~'` | 长按蓄力后缀 |
| `keyup` | `string \| RegExp` | `'!'` | 松开触发后缀 |
| `holdTime` | `number` | `500` | 蓄力时间(ms) |
| `comboTimeout` | `number` | `300` | 连击超时(ms) |
| `singleKeyAllowInFocus` | `boolean` | `false` | 焦点在可编辑元素时，单个可打印键仍触发该绑定 |

全部选项可通过 `inputs.config` 修改默认值：

```ts
inputs.config.split = ';'
inputs.config.modify = '-'
inputs.config.combo = '|'
inputs.config.wildcard = 'ANY'
inputs.config.loop = 'repeat'
inputs.config.hold = 'hold'
inputs.config.keyup = 'up'
inputs.config.holdTime = 1000
inputs.config.comboTimeout = 500
inputs.config.singleKeyAllowInFocus = true
```

`inputs.default` 是只读的，修改不会生效，请使用 `inputs.config`。

### `inputs.once(keys, scope?, fn?)`

只触发一次，触发后自动解绑。

```ts
inputs.once('enter', 'dialog', confirm)
// 等价于
inputs('enter', { scope: 'dialog', once: true }, confirm)
```

### `inputs.keyup(keys, scope?, fn?)`

按键松开时触发（自动追加 `!` 后缀）：

```ts
inputs.keyup('ctrl', resetCamera)
// 等价于
inputs('ctrl!', resetCamera)
```

### `inputs.loop()`

三种用法：

```ts
// 1. 绑定长按重复（自动追加 >）
inputs.loop('a', 'game', moveLeft)

// 2. 开关全局 auto-loop
inputs.loop(true)
inputs.loop(false)

// 3. 手动触发单帧检测
function update() {
  inputs.loop()
  requestAnimationFrame(update)
}
```

### `inputs.unbind(keys?, scope?)`

```ts
// 全部解绑
inputs.unbind()

// 解绑特定 scope 下所有绑定
inputs.unbind('*', 'system')

// 解绑特定快捷键（所有 scope）
inputs.unbind('a s d f')

// 解绑特定快捷键（指定 scope）
inputs.unbind('a s d f', 'game')
inputs.unbind('a s d f, ctrl+k', 'game')

// 通过 Bind 对象解绑
const bind = inputs('f5', reload)
bind.unbind()

// 批量
inputs.unbind([bind1, bind2])
```

### `inputs.init()`

手动初始化（可选，`inputs()` 或 `addScope()` 首次调用时会自动初始化）。

通常不需要显式调用，除非你要延迟初始化。

## Scope 管理

### `inputs.addScope(scope, keys?)`

```ts
// 添加空 scope
inputs.addScope('game')

// 添加 scope 并注册按键别名
inputs.addScope('game', { run: 'shift', jump: 'space', attack: 'z' })

inputs('run', 'game', sprint)     // shift
inputs('jump', 'game', doJump)    // space
```

创建后可直接修改 scope 的按键映射：

```ts
inputs.scopes['game'].keys['shift'] = 'sprint'  // 修改别名
inputs.scopes['game'].keys['z'] = 'attack'       // 新增映射
delete inputs.scopes['game'].keys['z']           // 删除映射
```

### `removeScope` / `scopeOn` / `scopeOff` / `scopeToggle`

```ts
inputs.removeScope('game')
inputs.scopeOn('editor')
inputs.scopeOff('editor')
inputs.scopeToggle('editor')

// 多个 scope
inputs.scopeOn('editor, terminal')
inputs.scopeOn(['editor', 'terminal'])
inputs.scopeOn('editor', 'terminal')

// 也可以是 DOM 元素
inputs.scopeOn(inputBox)
inputs.scopeToggle(inputBox)
```

## 属性

| 属性 | 类型 | 说明 |
|------|------|------|
| `inputs.keys` | `Record<string, boolean>` | 当前按下的所有键 |
| `inputs.scopes` | `Record<string, ScopeClass>` | 所有作用域 |
| `inputs.activeScopes` | | 当前激活的作用域 |
| `inputs.scopeNames` | `string[]` | 所有作用域名 |
| `inputs.activeScopeNames` | `string[]` | 激活的作用域名 |
| `inputs.binds` | `Bind[]` | 所有绑定 |
| `inputs.touch` | `boolean` | 触摸模式 |
| `inputs.mouses` | `number` | 鼠标按钮 bitmask |
| `inputs.mouse` | `MouseState` | 鼠标状态 |

### `inputs.mouse`

```ts
inputs.mouse.left       // boolean
inputs.mouse.right
inputs.mouse.wheel
inputs.mouse.back
inputs.mouse.forward
inputs.mouse.x          // clientX 别名
inputs.mouse.y          // clientY 别名
inputs.mouse.clientX
inputs.mouse.clientY
inputs.mouse.offsetX
inputs.mouse.offsetY
inputs.mouse.pageX
inputs.mouse.pageY
inputs.mouse.screenX
inputs.mouse.screenY
```

## 完整示例

### 编辑器快捷键

```ts
inputs('ctrl+s', 'global', () => saveAll())
inputs('ctrl+s', 'editor', () => saveFile())
inputs('ctrl+z', 'editor', undo)
inputs('ctrl+shift+z', 'editor', redo)
inputs('ctrl+f', 'editor', find)
inputs('ctrl+d', 'editor', duplicateLine)
inputs('ctrl+c', 'terminal', copy)
inputs('ctrl+v', 'terminal', paste)

inputs.scopeOff('editor')
inputs.scopeOn('terminal')
```

### 游戏快捷键

```ts
inputs.loop(true)

inputs.addScope('game', {
  run: 'shift',
  jump: 'space',
  attack: 'z',
  defend: 'x',
})

inputs.loop('w', 'game', () => move(0, -1))
inputs.loop('a', 'game', () => move(-1, 0))
inputs.loop('s', 'game', () => move(0, 1))
inputs.loop('d', 'game', () => move(1, 0))
inputs('run', 'game', sprint)
inputs('jump', 'game', doJump)
inputs('attack', 'game', attack)
inputs('mouseleft', 'game', shoot)

inputs('escape', 'game', () => inputs.scopeOff('game'))
```

### Konami Code

```ts
inputs('up up down down left right left right b a', () => {
  console.log('Konami Code activated!')
})
```

序列连击每个键需在 `comboTimeout`（默认 300ms）内按下。

## License

MIT
