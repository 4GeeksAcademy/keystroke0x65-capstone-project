# Experience — node-cli

<!-- Entry file (procedural lessons). Created automatically on first ADD_ROOT to experience/node-cli.md.
     roots = general lessons, deltas = condition-specific variations (when=), traps = failure records. -->

## Lessons
<!-- empty: reusable strategies that worked, with the reason they work -->

## Traps
<!-- empty: approaches that failed: what was tried, what happened, what to do instead -->
- [node-cli-0001] trap h=0 x=0 d=2026-12-05 labels=readline,stdin,cli :: FAILED: awaiting the sync connection before attaching readline 'line'/'close' listeners lost piped and fast-typed input. INSTEAD: attach listeners first and push startup and each line through one promise queue so they run in order.
