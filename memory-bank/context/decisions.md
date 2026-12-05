# Decisions — keystroke0x65-capstone-project

<!-- Entry file (ADR-style). One decision per root: "Chose X over Y because Z". When a decision
     changes, SUPERSEDE it — the old one moves to history/archive.md with the reason. -->

## Decisions
<!-- empty: architectural and product decisions with their rationale -->
- [dec-0003] root h=0 x=0 d=2026-12-05 labels=min-max,reports,mentor :: Min/max report: the mentor confirmed BRIEFING.md defines none and allowed an add-on, so the backoffice adds findShortestShipment and findLongestShipment, shown with the average in report distance.
- [dec-0004] root h=0 x=0 d=2026-12-05 labels=backoffice,design,styling :: The backoffice uses the TrackFlow palette and fonts in its own internal-tool layout rather than copying the website (owner decision). This conflicts with placing-product-code.md ('shares no marketing styling'); updating that protected rule needs approval.

## Chosen company
- [dec-0001] root h=0 x=0 d=2026-09-17 labels=decision,trackflow,capstone src="company-choice.md" :: The capstone company is TrackFlow because its logistics, data engineering, telemetry, resilience, and automation problems are considered relevant and realistic.

## Initial agent direction
- [dec-0002] root h=0 x=0 d=2026-09-17 labels=decision,agent,carrier src="company-choice.md" :: The initial AI agent idea is a carrier recommender that uses package weight, destination, and urgency to recommend the optimal carrier.
