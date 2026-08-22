# Choreboard

Chore scheduling for shared homes and offices, running entirely on your own network.

No cloud. No account. No subscription. An Android tablet on the wall holds all the data, and phones talk to it over local wifi.

---

## What this project is about

### The problem

Shared kitchens run on assumptions. Is the dishwasher clean or dirty? Did anyone start it? Whose turn was it? Can I take a glass out, or am I about to drink from a dirty one? In an office of twenty people, nobody knows, so nobody acts, and one person ends up doing everything.

### The idea

A cheap Android tablet mounted where people already stand. It shows today's chore blocks and one clear status line: **dirty**, **running**, or **clean**. Tap a block to say you loaded it, pick how long the cycle runs, and a timer starts on screen. When it finishes, whoever unloads it taps unload. Everyone with the app on their phone sees the same thing and gets a notification when the cycle ends.

### Why it works this way

The tablet is the server. That is the whole architecture.

- **No running costs.** No hosting bill, no domain, no database service. If the wifi works, the app works.
- **Your data stays in the building.** Nothing is uploaded anywhere, because there is nowhere to upload it to.
- **Nothing to configure.** An admin shows a QR code on the tablet, you scan it with a phone, you are in.

### Current scope

| Version | What it covers |
| --- | --- |
| **V1** (current) | Android tablet as host. iPhone and Android phones as clients. The dishwasher is the only chore, in "times per day" mode. Local network only. |
| **V2** | iPad as an experimental host. A second chore type, laundry. Timetable mode with calendar-style blocks and real start and end times. |
| **V3** | Access from outside the network, VLAN guidance, and proper transport security for untrusted networks. |

An iPad cannot host in V1 because iOS suspends background apps within seconds and offers no way to restart a dead service. Android can, using a foreground service. This is a platform limitation, not a preference.

### How it is built

```
apps/mobile        Expo app. Boots into host mode or client mode.
packages/core      Pure domain logic. State machines, event log, reducers, permissions.
packages/protocol  Wire format. Zod schemas and protocol version negotiation.
```

Three rules shape everything:

1. **`packages/core` is pure.** No I/O, no clock, no randomness, no React. It runs unchanged under Vitest in plain Node, which is why the same logic can later ship as a Docker container for people who would rather host on a Raspberry Pi.
2. **The event log is append-only.** Current state is derived by replaying events, never mutated in place. That is where the "who did what" history comes from, for free.
3. **The host clock is the only clock.** Every timestamp on the wire is absolute epoch milliseconds from the host, because phone clocks drift and a wrong dishwasher timer is worse than no timer.

For how the pieces fit together see [documentation/architecture/architecture.md](documentation/architecture/architecture.md), and for the wire format see [documentation/architecture/protocol.md](documentation/architecture/protocol.md).

### Licence

Apache License 2.0, see [LICENSE](LICENSE). Not GPL or AGPL, because those conflict with the App Store terms and Apple has removed apps over it.

---

## Getting started with development

### You need

|  |  |
| --- | --- |
| Node | 24.19.0, pinned in `.node-version`. Use [fnm](https://github.com/Schniz/fnm), it reads that file and behaves the same everywhere |
| pnpm | 11.22.0, installed via corepack. The exact version is pinned by `packageManager` in `package.json` |
| Android Studio | For the SDK, platform tools, and an emulator. adb plus a real device works too |
| A device | An Android phone or tablet with USB debugging on. The emulator works for UI, but LAN sockets between two emulators do not, so you need real hardware to test host and client together |

Everything below runs the same in PowerShell, Git Bash and WSL, with one exception: `scripts/seed-issues.sh` is a bash script and needs Git Bash or WSL. If you use both shells, note that fnm and pnpm are only on `PATH` in the shell you installed them from.

### First run

```bash
git clone https://github.com/Abdulrahman-Al-Hasbani/Choreboard.git
cd Choreboard

fnm use                  # picks up .node-version
corepack enable
pnpm install

pnpm typecheck && pnpm test
```

If those two pass, your toolchain is correct.

### Editor setup

Open the repo root as the workspace folder, not `apps/mobile`, or the workspace package imports will not resolve. VS Code will offer the recommended extensions from `.vscode/extensions.json` on first open, and `.vscode/settings.json` already turns on format on save with Prettier.

TypeScript 6.0 is newer than the version VS Code bundles, so accept the "use workspace version" prompt. Without it the editor reports errors that `pnpm typecheck` does not.

### Build the app

```bash
pnpm android
```

This runs `expo prebuild` and compiles a development build onto your connected device. The first run takes a while.

**Expo Go will not work.** `react-native-tcp-socket` contains native code, so you need a development build. Once it is installed, `pnpm mobile` starts the JS bundler and you get fast refresh as normal. You only need to rebuild when native dependencies or the config plugin change.

### Testing host and client together

You need two physical devices on the same wifi. Start the app on the tablet, choose "host this group", and it will display a QR code. Scan it from the phone. If the phone cannot connect, check that your router does not have client isolation, sometimes called AP isolation, turned on, since that blocks device-to-device traffic.

### Things that will bite you

- **Never edit `apps/mobile/android/`.** It is generated by `expo prebuild` and gitignored. Native changes go in an Expo config plugin under `apps/mobile/plugins/`.
- **Never import React, Expo, or `node:` modules into `packages/core`.** It has to stay runnable in plain Node.
- **`EXPO_PUBLIC_*` values are not secret.** They are compiled into the JS bundle. Nothing sensitive goes in `.env`.
- **Read the versioned Expo docs.** The SDK is on 57 and the API has moved between majors. https://docs.expo.dev/versions/v57.0.0/ is the reference, not whatever a search engine returns.
- **Vendor battery killers.** Xiaomi, Samsung and Huawei kill background services far more aggressively than stock Android. Test the host on a cheap tablet, not a flagship. Not yet solved, tracked as S6-6.

### Branching and releases

`dev` is the integration branch, `main` is the release branch. Both are protected: no direct pushes, no force pushes, no deletion, and every change arrives through a pull request with one approval and green CI.

Day to day work goes `feature -> dev`, squash merged, so one story becomes one commit. A release goes `dev -> main` as a **merge commit**, never a squash.

That distinction is the whole reason releases stay painless. A merge commit keeps every commit on `dev` as an ancestor of `main`, so the next release has a real merge base and git computes an honest diff. A squashed release would put main's content into a commit that shares no ancestry with the commits that produced it, and every release after that would show phantom conflicts over changes that were already shipped. GitHub enforces the right method per branch, so the wrong button is not offered.

After anything lands on `main`, `dev` needs that history back, otherwise the branches drift and the next release is built on a stale base. [.github/workflows/backmerge.yml](.github/workflows/backmerge.yml) does this automatically: on every push to `main` it checks whether `dev` already contains `main`, and if not it opens a back-merge pull request. Merge that with **Create a merge commit**. Squashing it would defeat the point.

After a normal release the back-merge is a formality that only moves the merge commit across. It matters after a hotfix that landed straight on `main`, which is real content `dev` would otherwise be missing.

If the automation cannot merge cleanly it fails loudly rather than guessing, and you finish it by hand:

```bash
git switch dev
git pull
git merge main          # resolve conflicts, no squash
git push
```

### Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branches, commit format, PR titles and what CI checks.

---

## Common commands

### Daily

| Command             | What it does                                                   |
| ------------------- | -------------------------------------------------------------- |
| `pnpm mobile`       | Start the Metro bundler for the development build              |
| `pnpm android`      | Build and install the dev client on a connected Android device |
| `pnpm typecheck`    | Type check every package                                       |
| `pnpm test`         | Run every test suite                                           |
| `pnpm format`       | Format everything with Prettier                                |
| `pnpm format:check` | Check formatting without writing, same as CI                   |

There is no eslint yet, so `pnpm lint` exists but does nothing.

### Working on one package

```bash
pnpm --filter @choreboard/core test
pnpm --filter @choreboard/core exec vitest      # watch mode
pnpm --filter @choreboard/core typecheck
pnpm --filter mobile exec expo start --dev-client
```

### Dependencies

```bash
# Anything that goes into the app, so Expo picks a compatible version
pnpm --filter mobile exec expo install <package>

# Anything else
pnpm --filter @choreboard/core add <package>
pnpm add -Dw <package>          # root tooling only
```

### Native rebuilds

```bash
pnpm --filter mobile exec expo prebuild --clean
pnpm android
```

Run this after changing `app.json`, adding a native dependency, or editing a config plugin.

### Diagnostics

```bash
pnpm --filter mobile dlx expo-doctor           # checks for version mismatches
adb devices                                    # is your device actually connected
adb logcat *:S ReactNative:V ReactNativeJS:V   # JS and native logs from the app
adb reverse tcp:8081 tcp:8081                  # if Metro cannot reach the device over USB
```

`app.json` does not set `android.package` yet, so there is no stable package name to filter logcat on. The tag filter above works regardless.
