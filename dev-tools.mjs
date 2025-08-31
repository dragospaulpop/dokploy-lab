#!/usr/bin/env bun

// Keep this file as a tiny loader so we can continue to run
// `bun dev-tools.mjs`. The Ink UI and logic live in TSX.
await import("./dev-tools.tsx");
