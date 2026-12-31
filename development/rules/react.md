# React rules

Rules for React code. They add to `frontend.md`.

1. Logic that uses React state, effects or subscriptions goes into a hook. A hook holds only that wiring.
2. Do not copy a prop into state with an effect. To start state from data that loads later, render the component only after the data has arrived, give it `key={record id}`, and pass the data to `useState`. A new record then gets fresh state.
3. A parent triggers a child through props. Use a ref handle (`useImperativeHandle`) only for an action that props cannot express, such as focus, scroll or an animation.
4. Memoize an expensive calculation (`frontend.md`, Rendering 1) with `useMemo` or a store's computed value.
