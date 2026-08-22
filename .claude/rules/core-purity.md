---
paths: ["packages/core/**"]
---

This package must run unchanged in plain Node under Vitest.

Forbidden imports: react, react-native, expo*, any `node:` builtin, any package that touches the filesystem, network, or native modules.

Forbidden calls: Date.now(), new Date() with no argument, Math.random(), crypto.randomUUID(). Take a Clock and an IdGenerator as arguments instead.

Every exported function needs a Vitest test.
