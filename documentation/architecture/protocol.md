# Protocol

The wire format between a Choreboard host and its clients. This is a specification for what is about to be built, not a description of something finished. Anything not yet decided is marked **OPEN** rather than guessed at, and an OPEN item is a decision someone has to make before the code that depends on it is written.

The schemas live in [`packages/protocol/src/index.ts`](../../packages/protocol/src/index.ts) and are the authority. Where this document and the code disagree, the code is right and this document is stale.

For where the protocol sits in the system, see [architecture.md](architecture.md).

## Transport

Clients connect to the host over a raw TCP socket on the local network. Default port 8737. No HTTP, no TLS, no relay.

Payloads are UTF-8 JSON.

**OPEN: framing.** TCP is a byte stream with no message boundaries, so frames have to be delimited and nothing has decided how. The two candidates are newline delimited JSON, which is trivial to debug but requires that no encoded frame ever contains a raw newline, and a four byte big-endian length prefix, which is unambiguous but opaque in a packet capture. Pick one before S2-4.

**OPEN: maximum frame size.** The initial log replica sent on join is the largest frame in the system and grows without bound as history accumulates. A receiver needs a size ceiling so a malformed length prefix cannot make it allocate arbitrarily, and the initial sync probably needs chunking rather than one enormous frame. Related to the catch-up question below.

## Envelope

Every frame in both directions, in both the handshake and normal operation, is an envelope.

```ts
{
  v: number,        // protocol version of the sender
  id: string,       // unique per sender, correlates a reply with its request
  from: string,     // device id of the sender
  seq: number,      // strictly increasing per sender, persisted across restarts
  sentAt: number,   // host epoch ms as the sender believes it to be, advisory
  sig: string,      // HMAC over everything above plus body
  body: unknown     // the message itself
}
```

`v` is a plain number and never a Zod literal. A frame from a version we do not speak has to parse far enough for us to answer "update the app" instead of failing as unreadable noise. Validating it as a literal makes version negotiation impossible, because the frame that tells you about the mismatch is the one that fails to parse.

`from` and `seq` together are the replay defence. A receiver records the highest `seq` it has accepted from each sender and drops anything at or below it. A signature proves a frame was authentic once, it says nothing about whether it is being sent for the second time, and a captured "loaded" frame replayed onto the wifi an hour later is exactly the attack the signing exists to stop.

`sentAt` is advisory. It is the sender's belief about host time, useful for diagnostics and for the clock offset handshake, and it is never the authority for anything written to the event log. Host assigned timestamps on events are, see [architecture.md](architecture.md).

`seq` is per sender on the socket and is not the event sequence number. Event sequence numbers are assigned by the host alone, exist only on committed events, and are a separate counter.

**OPEN: seq persistence and recovery.** The counter has to survive an app restart on both ends, or the first frame after a restart looks like a replay and gets dropped. Where it is stored, and what a receiver does when a sender's `seq` jumps backwards, which is what a reinstalled app looks like, is undecided. A reset needs to be distinguishable from an attack.

**OPEN: replies.** `id` correlates a reply with a request, but nothing says whether the reply carries a `replyTo` field or reuses the same `id`. Decide before the first request and response pair is implemented.

**OPEN: error frames.** There is no error body shape and no error code list. Version mismatch, bad signature, unknown token, illegal transition and permission denied all need to reach the other end as something a screen can render.

## Signing

Every frame is signed with an HMAC keyed on the group secret. Unsigned frames and badly signed frames are rejected before the body is parsed, so a hostile payload never reaches a schema.

The signature covers the entire envelope except `sig` itself, serialised canonically by `signingInput` in `packages/protocol`. Canonical means object keys sorted and no incidental whitespace, because both ends must produce byte-identical input or every signature fails for reasons that look nothing like the actual cause.

Signing only `body`, which is what the first draft did, leaves `v`, `from`, `seq` and `sentAt` rewritable in flight. An attacker who cannot forge a signature can still take a valid frame and change the sequence number on it, which defeats the replay defence using the sender's own signature.

`signingInput` returns the string to sign. The HMAC itself is computed in `apps/mobile/src/platform`, so `packages/protocol` stays free of crypto and I/O and remains testable in plain Node.

**OPEN: algorithm and encoding.** HMAC-SHA-256 is the obvious choice, but `expo-crypto` exposes digests and random bytes rather than a ready made HMAC, so either the construction is assembled from digests or another dependency comes in. Whether `sig` is hex or base64 is also undecided. S0-4 answers both, and until it does, nothing about the signing scheme is settled beyond what it covers.

**OPEN: comparison.** Signature comparison has to be constant time. Whether the chosen primitive gives that, or it has to be written, is part of the same spike.

## The group secret

The group secret is generated once when the group is created, 32 random bytes, and is the key for every HMAC in the group. It never appears in a QR code and never leaves the host except during the join exchange below.

**OPEN: storage.** Whether the secret lives in `expo-secure-store`, in the SQLite database next to the event log, or somewhere else, is undecided on both host and client. It should not sit in an exported backup in plain form, which interacts with S6-1.

**OPEN: rotation.** Nothing can currently rotate the group secret. Removing a member who still has it (S3-9) does not actually revoke their ability to sign, so member removal is enforcement by the host and not by cryptography. Decide whether that is acceptable for V1 and write it down either way.

## Version negotiation

`PROTOCOL_VERSION` is a single integer exported from `packages/protocol`. It is bumped only when a change makes an older build unable to read the wire format. Adding an optional field is not such a change. Removing a field, renaming one, or making an optional field required is.

On connect, both ends read `v` off the first envelope and compare it with `isSupportedVersion`. Because `v` parses for any integer, a mismatch is a normal condition that produces a readable answer rather than a parse failure.

**OPEN: mismatch policy.** Whether the host refuses a client on a lower version outright, or serves it in a degraded mode, is undecided, and so is which side is expected to update when a phone is ahead of the tablet. The user-facing answer, "update the app on the phone" versus "update the tablet", depends on this and cannot be written until it is settled.

**OPEN: range support.** Today one version is supported. If the host ever needs to speak to two client versions at once, `isSupportedVersion` becomes a range check and every schema needs a compatibility story. Not needed for V1, listed so the single version assumption is a recorded decision rather than an accident.

## Join payload

The payload encoded in the QR code the tablet displays.

```ts
{
  v: number,            // protocol version of the host
  host: string,         // LAN address, for example 192.168.1.20
  port: number,         // 1 to 65535
  groupId: string,
  inviteToken: string   // single use, exchanged for the group secret
}
```

The group secret is deliberately absent. A wall mounted tablet showing a permanent QR that contains the signing key hands permanent capability to anyone who photographs it from across the room, and makes rotation impossible without re-onboarding the group.

The exchange, specified in S3-10:

1. An admin opens the invite screen. The QR is only on screen while that screen is open, it is never left up on the wall.
2. The phone scans it and opens a socket to `host:port`.
3. The phone sends a join request signed with an HMAC keyed on `inviteToken`, not on the group secret, which it does not have. Every frame is signed from the very first one, so the signing rule has no exception carved into it.
4. The host verifies the token is known, unused and unexpired, then replies with the group secret and burns the token.
5. Every subsequent frame from that client is signed with the group secret.

A token is single use and expires ten minutes after it is shown. The secret crosses the LAN in the clear exactly once, during step 4. On a shared wifi, someone who knows the password and is capturing at that moment can read it. The window is a few seconds while a person stands at the tablet, and closing it properly needs a key agreement that `expo-crypto` cannot currently do, so it is an accepted V1 limitation and belongs in the V3 transport work.

**OPEN: token format.** Length, encoding and entropy source are undecided. 128 bits from a cryptographic random source is the sane default. `expo-crypto` provides the random bytes.

**OPEN: display name and device identity.** The client picks a display name on join (S3-4) and every envelope carries a `from` device id, but nothing says where that device id comes from, whether it is stable across a reinstall, or whether the host or the client mints it. It affects both the replay counter and member management.

## Message bodies

**OPEN: everything.** `body` is `unknown` in the envelope and there is no discriminated union of message types yet. The event payload schemas, the intent messages a client sends, the initial replica, the broadcast, the handshake frames and the clock offset exchange are all unwritten. `packages/protocol/src/events.ts` does not exist. The order of work for adding one is in `.claude/skills/SKILL-adding-an-event.md`.

**OPEN: catch-up after reconnect.** S3-5 sends the full log on connect and S3-6 catches up missed events after a drop. Whether a reconnect re-sends everything or asks for events after a known sequence number is undecided, and it decides whether the initial sync needs chunking.

**OPEN: clock offset exchange.** S3-8 says the client measures its offset from the host on connect. The round trip that measures it, and how the result is smoothed or re-measured on a long lived connection, is unspecified.

## Open items

| Area       | Decision needed                                        | Blocks      |
| ---------- | ------------------------------------------------------ | ----------- |
| Transport  | Frame delimiting, newline or length prefix             | S2-4        |
| Transport  | Maximum frame size and chunking                        | S3-5        |
| Envelope   | `seq` persistence and backwards jump handling          | S3-3        |
| Envelope   | Reply correlation, `replyTo` or reused `id`            | S3-3        |
| Envelope   | Error frame shape and code list                        | S3-3        |
| Signing    | HMAC algorithm, digest encoding, constant time compare | S0-4        |
| Secret     | Storage on host and client                             | S2-3, S3-10 |
| Secret     | Rotation, and whether removal revokes signing          | S3-9        |
| Versioning | Mismatch policy and which side updates                 | S3-3        |
| Join       | Invite token format and entropy                        | S3-10       |
| Join       | Device id origin and stability                         | S3-3, S3-9  |
| Bodies     | The entire message union                               | S1-1, S3-3  |
| Bodies     | Reconnect catch-up strategy                            | S3-6        |
| Bodies     | Clock offset round trip                                | S3-8        |
