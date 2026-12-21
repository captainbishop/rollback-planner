// Captured by validation/verify-chain.mjs from three running services.
export const servicesReport = {
  "schema": 3,
  "issueKey": "VERIFY-1",
  "environment": {
    "name": "release-pipeline"
  },
  "capturedAt": "2026-12-21T22:56:23.949Z",
  "source": {
    "kind": "ci",
    "runId": "50919521479-1",
    "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
  },
  "services": [
    {
      "name": "Deploy Gate",
      "current": "sha256:7281650edfd77ed0d1bb866c2f8465a6502b6f19f3f1cc77c923760a94976a2c",
      "target": "sha256:50f7359fa6408b576c7b4f9c93ebfd86a3256d8cda175420583b80f67b484d93"
    },
    {
      "name": "Release Review",
      "current": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "target": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1"
    },
    {
      "name": "Open Policy Agent",
      "current": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "target": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8"
    }
  ],
  "dependencies": [
    {
      "consumer": "Deploy Gate",
      "provider": "Release Review"
    },
    {
      "consumer": "Release Review",
      "provider": "Open Policy Agent"
    }
  ],
  "checks": [
    {
      "consumer": "Deploy Gate",
      "consumerVersion": "sha256:7281650edfd77ed0d1bb866c2f8465a6502b6f19f3f1cc77c923760a94976a2c",
      "provider": "Release Review",
      "providerVersion": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "result": "pass",
      "detail": "Accepted a maintainer and refused a viewer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Deploy Gate",
      "consumerVersion": "sha256:7281650edfd77ed0d1bb866c2f8465a6502b6f19f3f1cc77c923760a94976a2c",
      "provider": "Release Review",
      "providerVersion": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "result": "fail",
      "detail": "a viewer's deployment was accepted (expected 403 but was 202)",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Deploy Gate",
      "consumerVersion": "sha256:50f7359fa6408b576c7b4f9c93ebfd86a3256d8cda175420583b80f67b484d93",
      "provider": "Release Review",
      "providerVersion": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "result": "pass",
      "detail": "Accepted a maintainer and refused a viewer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Deploy Gate",
      "consumerVersion": "sha256:50f7359fa6408b576c7b4f9c93ebfd86a3256d8cda175420583b80f67b484d93",
      "provider": "Release Review",
      "providerVersion": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "result": "pass",
      "detail": "Accepted a maintainer and refused a viewer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Release Review",
      "consumerVersion": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "provider": "Open Policy Agent",
      "providerVersion": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "result": "pass",
      "detail": "The policy installed and approved a maintainer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Release Review",
      "consumerVersion": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "provider": "Open Policy Agent",
      "providerVersion": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "result": "fail",
      "detail": "the policy was rejected (expected 200 but was 400)",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Release Review",
      "consumerVersion": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "provider": "Open Policy Agent",
      "providerVersion": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "result": "pass",
      "detail": "The policy installed and approved a maintainer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    },
    {
      "consumer": "Release Review",
      "consumerVersion": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "provider": "Open Policy Agent",
      "providerVersion": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "result": "pass",
      "detail": "The policy installed and approved a maintainer.",
      "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50919521479"
    }
  ]
};
