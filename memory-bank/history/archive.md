# Archive

Superseded, deleted and promoted entries. Not loaded by default.

- 2026-09-24 SUPERSEDE batch=b-20260924-104634-26vq file=context/tech-stack.md reason="the website is now implemented and validated"
  - [stack-0002] root h=1 x=0 d=2026-09-17 labels=status,template,tooling src="README.md" :: The repository is currently a documentation and folder-structure skeleton; no root workspace runner or runnable applications are configured yet.
- 2026-10-23 SUPERSEDE batch=b-20261023-015205-yij5 file=context/tech-stack.md reason="stack changed: TS 5.9, Tailwind v4 via Vite plugin, motion libs"
  - [stack-0004] root h=0 x=1 d=2026-09-24 labels=react,vite,typescript :: The website uses React 19, TypeScript 6, and Vite 8 with @vitejs/plugin-react; Tailwind utility classes are loaded at runtime from jsDelivr.
- 2026-10-23 SUPERSEDE batch=b-20261023-015205-yij5 file=context/tech-stack.md reason="oxlint removed; build now prerenders"
  - [stack-0005] root h=0 x=1 d=2026-09-24 labels=website,build,lint :: From uis/website, npm run build passes TypeScript compilation and Vite production bundling, and npm run lint passes Oxlint.
- 2026-10-23 SUPERSEDE batch=b-20261023-015205-yij5 file=context/tech-stack.md reason="lint no longer exists"
  - [stack-0006] root h=0 x=0 d=2026-09-24 labels=status,template,tooling src="uis/website/package.json" supersedes=stack-0002 :: The repository remains documentation-first outside uis/website, while uis/website now contains a runnable React/Vite frontend with validated build and lint commands.
- 2026-12-05 SUPERSEDE batch=b-20261205-031223-wsmr file=context/architecture.md reason="backoffice is now built; the folder no longer holds only .gitkeep"
  - [arch-0007] root h=0 x=0 d=2026-11-19 labels=backoffice,uis,internal,folders src="uis/README.md" :: uis/backoffice is reserved for the internal TrackFlow app: its own layout, separate from the public website, entry view at /, with its own package.json and README. It is not built yet; the folder holds only .gitkeep.
- 2026-12-05 SUPERSEDE batch=b-20261205-031223-wsmr file=context/tech-stack.md reason="uis/backoffice is now runnable too"
  - [stack-0009] root h=0 x=0 d=2026-10-23 labels=status,template,tooling src="uis/website/package.json" supersedes=stack-0006 :: The repository remains documentation-first outside uis/website, which contains a runnable, prerendered React/Vite site with validated typecheck and build commands.
- 2026-12-05 SUPERSEDE batch=b-20261205-031223-wsmr file=progress.md reason="root src/ and index.html were moved; only the root package.json remains"
  - [prog-0008] root h=1 x=0 d=2026-11-19 labels=tech-debt,placement,milestone-2,backoffice src="index.html" :: Root index.html and src/ (Milestone 2 inventory, search, carrier and validation utilities with a CDN Tailwind tester) sit outside the mapped app folders; move them into uis/backoffice and remove the root copies and root package.json once approved.
- 2026-12-05 SUPERSEDE batch=b-20261205-031223-wsmr file=progress.md reason="backoffice now exists in uis/backoffice; the remaining step is the React rebuild"
  - [prog-0007] root h=0 x=0 d=2026-11-19 labels=next,backoffice,milestone-2,review :: Build uis/backoffice (Vite + React + TypeScript, internal layout, entry at /) and surface the Milestone 2 utility tester there; reviewer failed the milestone partly because it runs from root index.html instead.
