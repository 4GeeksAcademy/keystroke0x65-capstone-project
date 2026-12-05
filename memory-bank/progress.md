# Progress — keystroke0x65-capstone-project

<!-- Entry file. Changed only through memory.py apply. Move items between sections with UPDATE + section. -->

## Now
<!-- empty: work in progress -->
- [prog-0003] root h=0 x=0 d=2026-09-24 labels=status,website,frontend :: The TrackFlow website is implemented in uis/website with a React/Vite landing page, application form, responsive styling, and separate application.html routing.

## Next
<!-- empty: planned work, highest priority first -->
- [prog-0002] root h=0 x=0 d=2026-09-17 labels=next,telemetry,warehouse src="company-choice.md" :: Define the first implementation milestone, prioritizing centralized telemetry and logging or digitized warehouse restocking, then establish the required application structure.
- [prog-0004] root h=0 x=0 d=2026-09-24 labels=next,backend,application :: Connect the application form and website data to the planned centralized API; the current form renders client-side and has no persisted submission flow.
- [prog-0010] root h=0 x=0 d=2026-12-05 labels=next,backoffice,milestone-2,review supersedes=prog-0007 :: Rebuild uis/backoffice/index.html as a React + Vite + TypeScript + Tailwind app at /, keeping the current TrackFlow internal-tool design and reusing src/commands and /api/* unchanged.
- [prog-0011] root h=0 x=0 d=2026-12-05 labels=backoffice,validation :: Backoffice validators check every BRIEFING.md number rule but not required text fields or allowed values: a product with no name or category 'Toys' passes. Add presence and enum checks, test-first.

## Done
<!-- empty: completed milestones (keep the latest 15; consolidate archives older ones) -->
- [prog-0001] root h=1 x=0 d=2026-09-17 labels=status,trackflow src="git log --oneline -10" :: The project selected TrackFlow, populated CONTEXT.md, and completed the initial website milestone with landing and application pages.
- [prog-0005] root h=0 x=0 d=2026-10-23 labels=website,lighthouse,validation :: Website validated against uis/website/VALIDATEME.md and BRIEFING.md: contrast and form-focus fixes, README npx/Codespaces docs; local Lighthouse home 80-83 mobile / 100 desktop, application 94 / 100, screenshots saved in uis/website.
- [prog-0006] root h=0 x=0 d=2026-11-19 labels=agents,rules,skills,review :: Agent infrastructure tightened after review: all 16 rules declare scope, placing-product-code rule maps uis/website, uis/backoffice and services/, and git-skill and memory-bank gained acceptance criteria.
- [prog-0012] root h=0 x=0 d=2026-12-05 labels=milestone-2,backoffice,status :: Milestone 2 built in uis/backoffice: briefing bugs fixed (binary search mid, selectBestCarrier score, missing distance cost, empty-array throws), utils moved to const and array methods, added multi-field sort, price range filter, createdAt checks, shortest/longest shipment, synced CLI and redesigned page. 243 tests pass.

## Known issues
<!-- empty: bugs, tech debt, limitations still open -->
- [prog-0009] root h=0 x=0 d=2026-12-05 labels=tech-debt,placement,milestone-2,backoffice src="index.html" supersedes=prog-0008 :: Root src/ and index.html moved into uis/backoffice. Root package.json and node_modules remain: gsap, three and typescript from Milestone 1, duplicating uis/website's own deps. package.json is protected, so removing it needs developer approval.
- [prog-0013] root h=0 x=0 d=2026-12-05 labels=carrier,scoring,mentor :: Briefing carrier scoring lets UPS win SH-2024-8821 (Madrid, score 76.4, $30.89) although UPS does not operate in Spain, because coverage is only +20 of 100. Kept literal to the briefing; waiting on the mentor.
