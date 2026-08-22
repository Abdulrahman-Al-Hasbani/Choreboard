# Summary

<!-- What changed and why. One or two sentences is fine. -->

Closes #

## How to test

<!-- Steps for a reviewer. If it needs two physical devices on the same wifi, say so. -->

## Checks

- [ ] `pnpm format` run, `pnpm typecheck` passes, `pnpm test` passes
- [ ] New logic in `packages/core` has a Vitest test in this PR
- [ ] The PR covers one story, and the title is `[TICKET]-[Feature]` or `[TICKET]-[Fix]`

## Invariants

<!-- Tick what applies. Anything left unticked that should be ticked will be asked about in review. -->

- [ ] `packages/core` is still pure: no React, Expo, `node:` modules, clock or randomness
- [ ] No event row is updated or deleted, corrections are appended
- [ ] All times are absolute epoch milliseconds from the host clock, no durations on the wire
- [ ] Every new message is Zod validated on both send and receive
- [ ] Every new message is HMAC signed over the whole envelope, and replays are dropped
- [ ] The host assigns event sequence numbers, the client only sends intents
- [ ] `apps/mobile/android/` is untouched, native changes went in a config plugin
- [ ] No `.env` file, group secret or invite token is committed

## Scope

- [ ] Stays inside V1: Android host only, LAN only, dishwasher only, no ads
- [ ] No unrelated refactoring

## Open questions

<!-- Anything you were unsure about, and anything you had to decide that was marked OPEN in documentation/architecture/protocol.md. Update that document if you closed one. -->
