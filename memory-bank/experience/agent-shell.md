# Experience — agent-shell

<!-- Entry file (procedural lessons). Created automatically on first ADD_ROOT to experience/agent-shell.md.
     roots = general lessons, deltas = condition-specific variations (when=), traps = failure records. -->

## Lessons
<!-- empty: reusable strategies that worked, with the reason they work -->

## Traps
<!-- empty: approaches that failed: what was tried, what happened, what to do instead -->
- [agent-shell-0001] trap h=0 x=0 d=2026-12-05 labels=pkill,bash,servers :: FAILED: pkill -f <pattern> inside a compound bash command also matched and killed that shell (exit 144), skipping later steps. INSTEAD: start background servers with & and stop them by PID (kill $!), or find the PID with ss -ltnp.
