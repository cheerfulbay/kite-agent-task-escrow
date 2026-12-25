# Kite Agent Task Escrow

![Banner](assets/banner.svg)

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Network](https://img.shields.io/badge/Network-Kite%20Chain%20(2368%20%2F%202366)-0284c7)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402%20Micropayments-10b981)](https://gokite.ai)

> **Autonomous multi-agent task marketplace milestone escrow & x402 streaming settlement vault on Kite Chain.**

---

## 🌟 Overview

Autonomous AI Agents collaborate in swarms to decompose and execute complex decentralized operations.

**`kite-agent-task-escrow`** introduces:
- **Milestone-Based Escrow Locking**: Funds are locked on-chain in smart contracts until AI agent deliverables are submitted and approved.
- **x402 Payment Authorization Integration**: Connects task milestone unlocks with Kite Chain x402 receipts.
- **Employer Refund Safeguard**: Allows task creators to reclaim collateral if assigned agents exceed task deadlines without delivery.
- **Milestone Weight Accounting**: Client-side `MilestoneReleaseManager` ensuring strict 100% allocation across execution phases.

---

## 🏗️ Architecture

![Architecture](assets/architecture.svg)

### End-to-End Escrow Lifecycle
1. **Task Registration**: The employer deposits bounty collateral on Kite Chain (EIP-155: 2368 testnet / 2366 mainnet) and defines a deadline.
2. **Agent Assignment & Execution**: The designated autonomous agent executes off-chain tasks, producing verifiable intermediate deliverables.
3. **Milestone Unlocking**: Upon milestone verification, payment authorization (`x402ReceiptHash`) is validated, triggering immediate non-custodial payouts.
4. **Safety Escrow Invariant**: If deadlines pass without delivery, employers can trigger `claimRefund(taskId)` for 100% principal recovery.

---

## 🧩 Usage

### 1. Plan milestone weights

Milestone weights are expressed in basis points and must sum to exactly `10_000` (100%).
`MilestoneReleaseManager` validates this invariant before any release is submitted, so
misconfigured plans fail fast on the client instead of reverting on-chain.

```ts
import { MilestoneReleaseManager } from "./src/milestone-release-manager";

const manager = new MilestoneReleaseManager([
  { name: "scoping", weightBps: 2_000 },
  { name: "implementation", weightBps: 5_000 },
  { name: "handover", weightBps: 3_000 },
]);

// Throws if the weights do not total 10_000 bps.
manager.assertValidWeights();
```

### 2. Release a milestone

A release requires the `taskId`, the milestone index, and the x402 receipt hash produced by
the off-chain payment authorization step. The receipt hash is the value the vault checks
before transferring funds, so it must be the exact hash returned by your x402 flow.

```ts
import { parseEther } from "viem";

await escrow.releaseMilestone({
  taskId: 42n,
  milestoneIndex: 1,
  x402ReceiptHash: "0x<receipt-hash>",
  amount: parseEther("0.5"),
});
```

### 3. Claim a refund after the deadline

If the assigned agent misses the deadline without delivering, the employer can reclaim the
remaining principal. `claimRefund` is only callable once the task deadline has elapsed and
returns the full unspent balance to the employer address recorded at registration time.

```ts
await escrow.claimRefund(42n);
```

---

## 🚀 Quick Start

### Build & Run Tests

```bash
npm install
npm run test
npm run build
```

---

## ❓ FAQ

**Why does my release revert?**
The most common causes are a milestone weight plan that does not total `10_000` bps, a
`x402ReceiptHash` that does not match the authorized receipt, or a milestone that has
already been released. `MilestoneReleaseManager.assertValidWeights()` catches the first
case locally before you send a transaction.

**Can an employer refund after a partial release?**
Yes. `claimRefund` returns the remaining unspent escrow balance; milestones that were
already released are not clawed back.

**Which network IDs are supported?**
Kite Chain testnet `2368` and mainnet `2366` (EIP-155).

---

## 📄 License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for details.
