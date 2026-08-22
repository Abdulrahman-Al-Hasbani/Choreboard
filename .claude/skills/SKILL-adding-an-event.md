---
name: adding-an-event
description: This skill should be used when adding a new event type to the Choreboard event log, or when changing an existing event's payload. Covers the required order of changes across packages/core and packages/protocol, migration safety for the append-only log, and the tests that must exist before the change is complete.
---

# Adding an event type

The event log is append-only and permanent. An event you ship today will still be replayed by
someone's tablet in two years. Get it right the first time, because there is no migration path
that rewrites history.

## Order of work

1. **Define the payload schema** in `packages/protocol/src/events.ts` as a zod schema. Add it to
   the discriminated union keyed on `type`.
2. **Handle it in the reducer** in `packages/core`. An unknown event type must be ignored, never
   throw, so that an old client replaying a newer log degrades instead of crashing.
3. **Write the test first** if you can. At minimum, before finishing: one test that the event
   produces the expected state change, and one that replaying the same log twice gives the same
   result.
4. **Emit it** from the host or client code in `apps/mobile`.

## Rules

- Payloads carry absolute epoch milliseconds from the host clock. Never a duration, never a local
  timestamp.
- Payloads are self contained. Do not reference state that only exists in memory at emit time.
- Never change the meaning of an existing event type. Add a new one and leave the old handler in
  place forever.
- Adding an optional field is safe. Removing a field or making an optional field required is not.
- If the change is not backward compatible, bump `PROTOCOL_VERSION` and handle the mismatch during
  the connection handshake.

## Checklist before finishing

- [ ] Zod schema added to the union
- [ ] Reducer handles it, and ignores unknown types
- [ ] Determinism test passes
- [ ] Old logs without this event still replay correctly
- [ ] `pnpm typecheck && pnpm test` pass
