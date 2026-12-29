import { type Hex, isHex } from 'viem';

export interface FeeTier {
  minVolumeWei: bigint;
  feeBasisPoints: number; // e.g. 200 = 2.0%
}

export interface ProtocolFeeResult {
  totalBountyWei: bigint;
  feeAmountWei: bigint;
  contractorNetWei: bigint;
  appliedFeeBps: number;
}

export const DEFAULT_FEE_TIERS: FeeTier[] = [
  { minVolumeWei: 100_000_000_000_000_000_000n, feeBasisPoints: 100 }, // >= 100 ETH: 1.0%
  { minVolumeWei: 10_000_000_000_000_000_000n, feeBasisPoints: 150 },  // >= 10 ETH: 1.5%
  { minVolumeWei: 0n, feeBasisPoints: 250 },                            // Standard: 2.5%
];

/**
 * ProtocolFeeEngine
 * Computes tiered protocol commission rates based on historical volume and task size
 */
export class ProtocolFeeEngine {
  private feeTiers: FeeTier[];

  constructor(feeTiers: FeeTier[] = DEFAULT_FEE_TIERS) {
    this.feeTiers = [...feeTiers].sort((a, b) => (b.minVolumeWei > a.minVolumeWei ? 1 : -1));
  }

  public calculateFee(totalBountyWei: bigint): ProtocolFeeResult {
    if (totalBountyWei <= 0n) {
      throw new Error('totalBountyWei must be strictly positive');
    }

    let appliedFeeBps = 250;
    for (const tier of this.feeTiers) {
      if (totalBountyWei >= tier.minVolumeWei) {
        appliedFeeBps = tier.feeBasisPoints;
        break;
      }
    }

    const feeAmountWei = (totalBountyWei * BigInt(appliedFeeBps)) / 10000n;
    const contractorNetWei = totalBountyWei - feeAmountWei;

    return {
      totalBountyWei,
      feeAmountWei,
      contractorNetWei,
      appliedFeeBps,
    };
  }
}

/**
 * Lightweight edge-case assertions for ProtocolFeeEngine.
 * Runs at module load and throws on invariant violations.
 */
function assertFeeEngineInvariants(): void {
  const engine = new ProtocolFeeEngine();

  // Zero and negative bounties must be rejected.
  for (const invalid of [0n, -1n, -1_000_000_000_000_000_000n]) {
    let threw = false;
    try {
      engine.calculateFee(invalid);
    } catch {
      threw = true;
    }
    if (!threw) {
      throw new Error(`expected calculateFee(${invalid}) to throw`);
    }
  }

  // Exact tier boundaries select the higher-volume tier.
  const at100Eth = engine.calculateFee(100_000_000_000_000_000_000n);
  if (at100Eth.appliedFeeBps !== 100) {
    throw new Error(`expected 100 ETH boundary to apply 100 bps, got ${at100Eth.appliedFeeBps}`);
  }

  const at10Eth = engine.calculateFee(10_000_000_000_000_000_000n);
  if (at10Eth.appliedFeeBps !== 150) {
    throw new Error(`expected 10 ETH boundary to apply 150 bps, got ${at10Eth.appliedFeeBps}`);
  }

  // Below the lowest nonzero tier falls back to the standard 2.5% rate.
  const small = engine.calculateFee(1_000_000_000_000_000n);
  if (small.appliedFeeBps !== 250) {
    throw new Error(`expected sub-threshold bounty to apply 250 bps, got ${small.appliedFeeBps}`);
  }

  // Fee + net must always equal the total bounty.
  for (const result of [at100Eth, at10Eth, small]) {
    if (result.feeAmountWei + result.contractorNetWei !== result.totalBountyWei) {
      throw new Error('feeAmountWei + contractorNetWei must equal totalBountyWei');
    }
  }

  // Custom tiers must be sorted regardless of input order.
  const custom = new ProtocolFeeEngine([
    { minVolumeWei: 0n, feeBasisPoints: 300 },
    { minVolumeWei: 5_000_000_000_000_000_000n, feeBasisPoints: 50 },
  ]);
  const customResult = custom.calculateFee(6_000_000_000_000_000_000n);
  if (customResult.appliedFeeBps !== 50) {
    throw new Error(`expected custom tier to apply 50 bps, got ${customResult.appliedFeeBps}`);
  }
}

assertFeeEngineInvariants();
