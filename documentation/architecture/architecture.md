# Architecture

What Choreboard is and why anyone would want it is in the [README](../../README.md). This document is only about how it is put together. The wire format has its own spec in [protocol.md](protocol.md).

## Host and client

Exactly one device is the host. It is an Android tablet, it runs a foreground service so the operating system does not reclaim it, and it holds the only authoritative copy of the data in SQLite. Everything else on the wifi is a client.

Android only, because iOS suspends background apps within seconds and gives an app no way to restart a dead service. A host that dies when someone locks the screen is not a host. iPad hosting is a V2 experiment with a warning screen attached, and phones are clients in every version.

Clients never write authoritative history. A client sends an intent, "I loaded this block", the host checks whether that is legal, stamps it with the next sequence number and its own clock, appends it, then broadcasts the resulting event to everyone. That is the single rule that keeps conflict resolution out of V1 entirely: two phones cannot produce diverging histories if neither is allowed to number its own events.

Where the code lives:

| Concern                                             | Location                   |
| --------------------------------------------------- | -------------------------- |
| Domain rules, state machines, reducers, permissions | `packages/core/src`        |
| Wire schemas and version negotiation                | `packages/protocol/src`    |
| Accepting connections, broadcasting, auth           | `apps/mobile/src/host`     |
| Reconnect, replica sync                             | `apps/mobile/src/client`   |
| SQLite, sockets, notifications, camera, keep-awake  | `apps/mobile/src/platform` |

`packages/core` imports nothing that touches the filesystem, network, clock or randomness. It takes a clock and an id generator as arguments. That is not purism: it is what lets the same domain logic run under Vitest in plain Node today, and ship as a Docker container for people who would rather host on a Raspberry Pi later, without a rewrite.

## The event log

The log is append-only. Rows are never updated and never deleted. Current state is a fold over the events, recomputed by replaying them, never stored as the truth.

Three things fall out of that for free. The history of who did what is the data structure itself rather than an audit table bolted on beside it. A mistake is fixed by appending a corrective event, so the record of the mistake survives, which matters when the argument is about whose turn it was. And two devices that have seen the same events are provably in the same state, which is what makes a replica worth anything.

Each event carries the device that authored it, the sequence number the host assigned, the host timestamp, and a payload. Reducers live in `packages/core` and are pure functions from state and event to state. Replaying the same log twice has to give the same answer, and that is a test, not an aspiration.

An unknown event type is ignored, never thrown on. An old client that replays a log containing events from a newer build should degrade quietly rather than refuse to start.

Replay cost grows with history, so app start does too. S0-3 measures ten thousand events with WAL enabled before anything is built on top of the assumption that this stays fast.

## Replicas and losing the tablet

Every client stores the full event log, not a summary and not the current state. Five phones in the house means five complete backups of the group, which is the answer to the question the whole architecture invites: what happens when the tablet dies.

Recovery is promotion. An admin's device that holds a full replica takes over as host and the group carries on with its history intact. In V1 that device has to be an Android one, for the same background execution reason the tablet is. On top of that the host can export the log to a file, and writes a rotating weekly backup, so the group survives every device disappearing at once.

The unsolved part is discovery. The remaining phones were pointed at an IP and port that no longer answers, and the device that would have told them where to look next is the one that died. Today the answer is that the new host shows a QR code and everyone rescans. Automatic discovery is not in V1.

## Transport and joining

Clients reach the host over a raw TCP socket on the local network. There is no HTTP server, no relay, no tunnel, and nothing outside the building is contacted at any point.

Every frame in both directions is validated against a Zod schema from `packages/protocol` and carries an HMAC signature computed with the group secret. The signature covers the whole envelope rather than just the body, and each frame carries a per-sender sequence number so a receiver can drop one it has already seen. Signing without that would leave a captured "loaded" frame replayable by anyone on the wifi, which is precisely the attack worth caring about here.

There is no TLS in V1, deliberately. The threat model is a stranger on the office VLAN spoofing "chore done", not someone reading who unloaded the dishwasher. Integrity matters, confidentiality does not, and a certificate story for devices with no domain name costs more than it returns. V3 revisits this for untrusted networks.

Joining works like this. An admin opens the invite screen on the tablet, which displays a QR code containing the host address, the port, the group id and a single-use invite token. The phone scans it, connects, and signs its join request with the invite token rather than with the group secret, which it does not have yet. The host verifies the token, hands back the group secret, and burns the token. Every frame after that is signed with the group secret.

The group secret is never in the QR code. If it were, anyone who photographed the tablet from across the kitchen would hold permanent signing capability, and it could never be rotated without re-onboarding the whole group. The cost of doing it this way is that the secret crosses the LAN in the clear exactly once, for the couple of seconds someone is standing at the tablet scanning a code that is only on screen while an admin has that screen open. That is a known and accepted V1 limitation.

## Clock authority

The host clock is the only clock. Every timestamp on the wire is absolute epoch milliseconds sourced from the host.

Nothing that drives a timer or a notification is ever transmitted or stored as a relative duration. A cycle is not "eighty minutes from now", it is "ends at 1700000100000", because the two stop being the same statement the moment a message is delayed or a device sleeps. A client measures its offset from the host when it connects and uses that to display times, but it never becomes the authority for one. The on-screen countdown is computed from the host's end timestamp, not from a local interval that has been ticking since the screen turned on, and the unload notification is scheduled against that same timestamp.

## Known risks

The whole product rests on `react-native-tcp-socket` behaving under React Native 0.86 with the New Architecture. If it does not, the fallback is a different transport and [protocol.md](protocol.md) changes shape, so S0-1 confirms it before Sprint 1 starts.

Aggressive vendor battery management kills foreground services on some Android skins regardless of what the documentation promises, which is why the host is tested on a cheap tablet rather than a flagship.

The admin PIN keeps housemates out of the settings screen. It is not a security boundary against someone holding the tablet, and no part of the design should come to depend on it being one.
