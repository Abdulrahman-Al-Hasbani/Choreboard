# Choreboard: Claude Code Instructions

## Project

Choreboard is a LAN-first chore scheduling app. An Android tablet runs the app in host mode and holds the source of truth. Phones connect to it over the local network as clients. There is no cloud backend, no domain, and no external service of any kind.

Monorepo, TypeScript everywhere, pnpm workspaces plus Turborepo. Apache-2.0, see `LICENSE`.

```
apps/mobile        Expo app. Boots into host mode or client mode.
packages/core      Pure domain logic. Chore state machines, event log, reducers, permissions.
packages/protocol  Wire format. Zod schemas and protocol version negotiation.
```

## Versions

These move fast and the APIs change between majors. Read the versioned documentation for the version pinned here, never the latest docs and never what you remember. If a version below disagrees with the manifest, the manifest wins and this section is stale, say so.

| What | Version | Pinned in | Documentation |
| --- | --- | --- | --- |
| Expo SDK | 57 | `apps/mobile/package.json` | https://docs.expo.dev/versions/v57.0.0/ |
| React Native | 0.86.2 | `apps/mobile/package.json` | https://reactnative.dev/versions |
| React | 19.2.3 | `apps/mobile/package.json` | https://react.dev/reference/react |
| TypeScript | 6.0.3 | `package.json`, `tsconfig.base.json` | https://www.typescriptlang.org/docs/ |
| Node | 24.19.0 | `.node-version` | https://nodejs.org/docs/latest-v24.x/api/ |
| pnpm | 11.22.0 | `packageManager` in `package.json` | https://pnpm.io/motivation |
| Turborepo | 2.10.11 | `package.json` | https://turborepo.com/docs |
| Zod | 4.4.3 | `packages/protocol/package.json` | https://zod.dev |
| Vitest | 4.1.11 | every package | https://vitest.dev/guide/ |
| Prettier | 3.9.6 | `package.json` | https://prettier.io/docs/en/ |

Expo 57 is current and its API surface has moved since earlier majors. Read https://docs.expo.dev/versions/v57.0.0/ before writing anything that touches `expo-*`, and check the versioned page for the specific module rather than assuming an older signature still works. The same applies to Zod 4 and Vitest 4, both of which broke API from their previous major.

`tsconfig.base.json` turns on `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `isolatedModules`. Indexing an array gives you `T | undefined`, and type only imports need `import type`. Do not loosen these to make code compile.

## Your task

Read your task from `./.claude/Tasks/` (or the path specified when starting the session). Do not begin work until you have read and understood the task scope.

## V1 scope boundaries

These are hard limits. Do not add code for them even if it seems obviously useful. Ask for permission if needed

- **Host is Android only.** iOS and iPadOS are client only. Do not write iOS host code paths, do not add iOS background task handling for the server, do not branch on Platform.OS to start a server on iOS. iPad hosting is V2.
- **LAN only.** No relay, no tunnel, no port forwarding helper, no external services, no telemetry, no crash reporting SDK. Remote access and VLAN hardening are V3.
- **The dishwasher is the only chore.** Do not write a second chore type and do not generalise the chore model past what the dishwasher actually needs. Laundry and timetable mode are V2.
- **No ads.** No ad SDK, no ad slot, no placeholder for one, on any screen.

## Rules

### Scope

- Only modify files explicitly mentioned in the task or the chat
- Do not refactor unrelated code
- Save generated explanation files to `./.claude/Explanations/`
- Ignore and don't index files covered in the .gitignore

### Architecture

- Domain rules, state machines, reducers, permission checks => `packages/core/src/`
- Wire formats and validation schemas => `packages/protocol/src/`
- Screens and navigation => The entry point is `apps/mobile/App.tsx`. Adding expo-router belongs to the first screen task
- Device I/O: sqlite, sockets, notifications, camera, keep-awake => `apps/mobile/src/platform/`
- Host server behaviour: connection handling, broadcast, auth => `apps/mobile/src/host/`
- Client connection behaviour: reconnect, replica sync => `apps/mobile/src/client/`
- Shared UI components => `apps/mobile/src/ui/`
- Services and functionalities don't go in the components themselves but in service files
- Components should be as split up as possible
- i18n is not set up yet. When it lands it is central and split into multiple files per component and use case: errors, buttons, page names. Until then do not scatter user facing strings through component bodies, they have to be cheap to extract

### Invariants

Breaking any of these is a bug even if the tests pass.

1. **`packages/core` is pure.** It must not import react, react-native, expo, any `node:` module, or anything that touches the filesystem, network, clock, or randomness. If core needs the current time or an ID, take it as a function argument or an injected interface. Core must run unchanged under Vitest in plain Node.
2. **The event log is append-only.** Never UPDATE or DELETE rows in the events table. All current state is derived by replaying events. If something looks wrong, append a corrective event.
3. **All times are absolute epoch milliseconds, sourced from the host clock.** Never store or send a relative duration for anything that drives a timer or a notification. Client clocks drift.
4. **Every message crossing the socket is validated with a zod schema from `packages/protocol`, on both send and receive.** Never trust the shape of parsed JSON, in either direction.
5. **Every message is HMAC signed with the group secret.** The signature covers the whole envelope except `sig` itself, never the body alone, otherwise everything around the body is free to tamper with in flight. Reject unsigned or badly signed messages before parsing the payload. Do not add TLS unless a task explicitly asks for it.
6. **A valid signature does not make a frame fresh.** Drop any frame whose `seq` you have already seen from that sender. Without this, anyone on the wifi can capture a legitimate "loaded" frame and replay it later, which is exactly the attack the signing is there to stop.
7. **The host assigns sequence numbers.** Clients never number their own events. A client sends an intent, the host validates it, stamps it with the next sequence and its own clock, appends it, then broadcasts. This is what keeps the tablet the single source of truth and keeps conflict resolution out of V1 entirely.
8. **The version field stays parseable forever.** `v` is a plain number in every schema, never a zod literal. A frame or QR code from another version has to parse far enough for us to answer "update the app" instead of failing as unreadable noise. Version negotiation is impossible otherwise.
9. **Never hand edit `apps/mobile/android/`.** It is generated by `expo prebuild` and will be overwritten. Native changes go in an Expo config plugin under `apps/mobile/plugins/`.

### Markdown and documentation

- Never hard wrap prose. A paragraph is one single line, however long it gets, and the viewer wraps it. Do not end a line early to keep it under some width, and do not add trailing backslashes or double spaces to force breaks
- A newline in a markdown file means a new paragraph, list item, heading or table row, nothing else
- `proseWrap` is set to `never`, so `pnpm format` will unwrap anything that slips through
- Tables, code blocks and list items are the exception, they stay on their own lines

### Code style

- Prettier owns all formatting. Run `pnpm format` before finishing, and `pnpm format:check` is enforced in CI. Do not hand format around it and do not add prettier ignore comments without a reason
- There is no eslint config, so `pnpm lint` still does nothing. Prettier is not a linter, it will not catch unused variables or bad types, `pnpm typecheck` is what does that
- Keep functions small and readable
- Comment the _why_, not the _what_, keep comments short and to a minimum
- Match the surrounding code's style for comments, naming, and ordering
- No emojis, no em dashes, no non-standard UTF-8 characters
- Prefer discriminated unions over boolean flags for state
- No `any`. If a type is genuinely unknown, use `unknown` and narrow it
- Always use arrow notation for standalone functions. Class methods are the exception
- Always use types instead of interfaces unless an interface is needed
- Chores are modelled as a class hierarchy: a base chore with the dishwasher as the first subclass.
- Classes hold behaviour, never state. Current state is always derived by replaying the event log, so nothing is cached on the instance and no setter mutates it
- Everything else stays functions and discriminated unions. Do not reach for a class because something has several related helpers

### Safety

- Run `pnpm typecheck` and `pnpm test` before finishing
- If any check fails, fix it before stopping
- Any new logic added to `packages/core` needs a Vitest test in the same task
- Never commit a `.env` file or anything containing a group secret or invite token

### When unsure

- Do not guess
- Leave a `// TODO:` comment and explain the uncertainty in the chat and in the explanation file
- Anything the protocol has not settled is marked OPEN in `documentation/architecture/protocol.md`. Raise it, do not invent an answer for it

## Exploration

- Do NOT read architecture or reference files unless the task explicitly requires it
- Only read files listed in the task scope, plus any files they import that you need to understand
- If you need to read a file NOT in the scope, state why before doing it

## Finishing

- After all checks pass, write the explanation to `./.claude/Explenations/{task-title}-summary.md`, then report the summary of changes and a link to that file
- `.claude/Explenations/` is gitignored, so nothing written there ever reaches a PR. Use it only for scratch that is not meant to be reviewed

## Reference files

- Architecture overview: `./documentation/architecture/architecture.md`
- Protocol spec: `./documentation/architecture/protocol.md`
