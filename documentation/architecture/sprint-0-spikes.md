# Sprint 0 spike results

A spike is done when a decision is written here, not when the code runs. This document holds the answers. Where an answer is still missing it says so, and that spike is not finished.

The harness that produces the answers is the app itself. Launch it, pick a spike, run the steps, read the log. Every screen ends in a pass or fail badge and a timestamped log you can read off the tablet.

| Spike | Question | Status |
| --- | --- | --- |
| S0-1 | Can a mounted tablet hold a socket open all day? | harness ready, needs a device run, one part still open |
| S0-2 | Do notifications fire within seconds of their target? | harness ready, needs a device run |
| S0-3 | Does replaying the event log stay fast? | harness ready, needs a device run |
| S0-4 | Can `expo-crypto` build a working HMAC? | **answered, yes** |

## What is already answered, without a device

Two of these were answerable by reading the pinned packages, and the answers change what gets built.

**`expo-crypto` has no HMAC.** It exposes `digest(algorithm, BufferSource)`, `digestStringAsync`, `getRandomBytes` and `randomUUID`, and nothing else. There is no keyed MAC. HMAC-SHA-256 is therefore assembled from the raw digest in `apps/mobile/src/platform/crypto.ts`, the standard two pass construction with the 0x36 and 0x5c pads over a 64 byte block. That closes the "algorithm and encoding" OPEN item in [protocol.md](protocol.md) as far as availability goes: HMAC-SHA-256 with a hex signature, no new dependency. Signature comparison is byte constant time in `equalsInConstantTime`, which closes the comparison OPEN item.

**`react-native-tcp-socket` is an old architecture module.** Version 6.4.2 ships plain Java modules and declares no `codegenConfig`, so under React Native 0.86 it runs through the interop layer rather than as a Turbo Module. It is not broken by that, but it is not verified either, and it is the single dependency the entire product rests on. S0-1 is the thing that decides whether the architecture survives, and it has to run on real hardware before Sprint 1 starts.

## S0-1 TCP server stays alive

The harness hosts a real TCP server on the tablet and connects a real client to it. One device can also test itself against `127.0.0.1`, which is enough to prove the module loads and frames move before you find a second device.

The screen shows uptime, live connection count and frames accepted, so the twenty four hour criterion is read off the screen in the morning rather than inferred. Keep awake is a toggle, so you can tell the difference between "the socket died" and "the screen went off".

The host prints its own LAN address as soon as the first client connects, taken from the accepted socket. There is no dependency that reports the device IP, and adding one was not worth it for a spike.

**Still open.** A true Android foreground service needs a native `Service` class, which needs Kotlin in a config plugin, and shipping unverified native code helps nobody. `apps/mobile/plugins/withLanHostPermissions.js` declares the permissions that service will need, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `WAKE_LOCK`, `POST_NOTIFICATIONS` and the network ones, and turns on `usesCleartextTraffic` because the whole protocol is unencrypted JSON over a LAN socket. What the harness measures today is whether the socket survives with the app foregrounded and the screen held on. That is the useful half of the question, and it is the half that fails first. The other half, whether the socket survives the app going to background, is not answered until the service exists.

Run it on a cheap tablet, not a flagship. Vendor battery management is the expected failure mode.

## S0-2 Notifications fire on time

The reminder is scheduled against an absolute epoch millisecond target, never a delay, which is the same rule the real timer will follow. When it arrives the harness compares the delivery moment against the target carried in the notification payload and logs the drift. Under five seconds passes, anything worse fails, because a dishwasher timer that is minutes out is worse than no timer.

Three delays are offered: ten seconds to prove the wiring, one minute, and three hours which is the realistic case. Background the app or force quit it and come back.

## S0-3 Event log replay stays fast

Writes ten thousand events in a single transaction with WAL enabled, then replays them through a fold into derived state, and reports both numbers. The screen refuses to report a result if `journal_mode` does not come back as `wal`, because the numbers mean nothing otherwise.

The read number is the one that matters. Replay is what happens on every cold start, so it is the number that decides whether this architecture survives a year of history. The harness fails the spike above one second.

## S0-4 Signed frames survive tampering

This one is answered, and it runs entirely on device with no second phone.

Eight checks, all passing in the harness logic and covered by unit tests where the logic is pure:

- a 32 byte group secret comes from `expo-crypto`
- an envelope signs, and the signature is 64 hex characters
- an honest frame verifies
- the same frame sent twice is dropped as a replay
- a frame whose body was swapped after signing is refused
- a frame whose `seq` was rewritten in flight is refused, which is what proves the signature covers the whole envelope and not just the body
- a frame signed with the wrong secret is refused
- a frame claiming a newer protocol version is refused as a version mismatch rather than as noise, which is what makes negotiation possible

The screen also reports how long one signature takes, which is worth knowing on a cheap tablet since every frame in the system pays it twice.

## Decisions this produced

**Framing is newline delimited JSON.** `protocol.md` lists framing as OPEN with two candidates. The harness implements NDJSON, because `JSON.stringify` never emits a raw newline, so the delimiter cannot collide with frame content, and a packet capture stays readable. There is a unit test asserting exactly that property. This is a recommendation from the spike, not yet a ratified decision: update the OPEN item in [protocol.md](protocol.md) if you agree.

**Frames are handled strictly in order.** Several frames can arrive in a single TCP chunk. Verifying them concurrently lets the replay guard record sequence numbers out of order, which silently breaks the very protection it exists to provide. The frame reader serialises handling, and there is a test for it.

**HMAC-SHA-256, hex encoded, assembled from digests.** See above. Recommend closing the two signing OPEN items in `protocol.md`.

## What the harness deliberately does not do

The group secret is typed in by hand on both devices. Trading an invite token for the secret is S3-10 and is not in Sprint 0.

There is no navigation library. Four screens behind a discriminated union do not justify adding `expo-router` to a throwaway harness, especially when the harness exists to test whether the native dependencies work at all. Expo Router lands with the first real screen.

Nothing here writes to the real event log schema, uses the real chore model, or is meant to survive into V1. The code is clean because the patterns are worth keeping, not because these files are.
