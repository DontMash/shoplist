# Shared manual item order

**Status:** accepted

Shoplist stores a participant-selected Manual item order as durable shared list state, separately from each list session's local Display sort preference. A reorder mutation carries the complete ordered List Item ID sequence and is applied with the existing Operation ID and List revision guarantees; accepted reorders use last-accepted-mutation-wins semantics, while stale or incomplete sequences preserve current items deterministically. This keeps the collaborative state model explicit and makes the React/SortableJS UI an optimistic projection rather than a second source of truth.

**Considered Options:** A local-only browser order would avoid collaboration conflicts but would make a shared list appear inconsistent across participants. Relative move operations could merge concurrent changes more precisely, but the complete sequence is easier to validate atomically and matches the visible result of a drag for the small lists Shoplist targets.
