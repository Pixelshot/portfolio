# React, from react.dev

Each rule links to the page it comes from. Read that page when a case is not clear.

## Components

- **One component, one job.** When it grows, split it into smaller ones. [Thinking in React](https://react.dev/learn/thinking-in-react)
- **Declare components at the top level of a file**, never inside another component. An inner one is a new component on every render, so it is slow and loses its state. Pass it props. [Your first component](https://react.dev/learn/your-first-component)
- **Rendering is pure.** Same props and state, same result. Do not change props, state or anything that existed before the render. [Components and Hooks must be pure](https://react.dev/reference/rules/components-and-hooks-must-be-pure)
- **Lists need keys from the data**, stable and unique among their neighbors. An index breaks when the order changes, and a random key rebuilds everything each time. [Rendering lists](https://react.dev/learn/rendering-lists)

## State

- **Keep as little state as possible.** Work out everything else while rendering. If a value comes from props, never changes, or can be calculated, it is not state. [Thinking in React](https://react.dev/learn/thinking-in-react)
- **Refs are an escape hatch**, for timers, DOM elements and values that do not affect what is on screen. Do not read or write `ref.current` during rendering. [Referencing values with refs](https://react.dev/learn/referencing-values-with-refs)
- **`useMemo` only makes things faster.** The code must work without it. [useMemo](https://react.dev/reference/react/useMemo)

## Effects

- **Effects are for things outside React**: the browser, a timer, a 3D scene, a network connection. [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- **No Effect to prepare data for rendering, and none to handle a click.** Calculate the first while rendering, and do the second in the event handler. [You might not need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- **Whatever an Effect starts, its cleanup stops.** Mounting twice must behave like mounting once. [Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- **Two unrelated jobs are two Effects.** [Reusing logic with custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
- **Need the latest props or state in something an Effect calls, without restarting it?** Use `useEffectEvent`. Call it only from Effects of the same component or hook, do not pass it on, and do not use it to silence a missing dependency. [useEffectEvent](https://react.dev/reference/react/useEffectEvent)
- **To read a value that lives outside React**, such as the time or the network state, use [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore).
- **A long Effect usually hides a plain function or class.** Move the work out, and leave the Effect to start and stop it. [Reusing logic with custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)

```tsx
useEffect(() => {
    if (!root.current) return
    return followScroll(root.current, onClock) // starts it, and returns how to stop it
}, [root])
```

## Custom hooks

From [Reusing logic with custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks):

- A hook shares logic, not state. Each call has its own state.
- Only call it `use…` if it calls hooks. Otherwise it is a normal function.
- Name it after what it is for: `useOnlineStatus`. Avoid `useMount` and other names for a moment in React's life.
- Not every small repeated bit needs a hook. Some duplication is fine.

## Rules of Hooks

Call hooks at the top level of a component or hook, never in a condition, a loop or after an early return. Keep React's ESLint plugin on, and fix what it reports instead of switching it off. [Rules of React](https://react.dev/reference/rules)
