import { describe, it, expect } from 'vitest';
import { ProtocolFeeEngine } from '../src/fee-engine.js';

/**
 * Verifies the protocol fee tiers applied to milestone escrow bounties.
 *
 * The engine charges 250 bps (2.5%) for standard bounties and a reduced
 * 150 bps (1.5%) once the bounty reaches 10 ETH. All amounts are expressed
 * in wei to match the on-chain settlement vault.
 */
describe('ProtocolFeeEngine', () => {
  const engine = new ProtocolFeeEngine();

  it('applies standard 2.5% fee tier for smaller bounties', () => {
    // 1_000_000 wei at 250 bps => 25_000 wei fee, 975_000 wei net.
    const res = engine.calculateFee(1_000_000n);
    expect(res.appliedFeeBps).toBe(250);
    expect(res.feeAmountWei).toBe(25_000n);
    expect(res.contractorNetWei).toBe(975_000n);
  });

  it('applies reduced 1.5% fee tier for volume >= 10 ETH', () => {
    // 10 ETH at 150 bps => 0.15 ETH fee, 9.85 ETH net.
    const bounty = 10_000_000_000_000_000_000n; // 10 ETH
    const res = engine.calculateFee(bounty);
    expect(res.appliedFeeBps).toBe(150);
    expect(res.feeAmountWei).toBe(150_000_000_000_000_000n);
    expect(res.contractorNetWei).toBe(9_850_000_000_000_000_000n);
  });

  it('throws on zero or negative bounty', () => {
    // The fee engine requires a strictly positive bounty to compute a fee.
    expect(() => engine.calculateFee(0n)).toThrow('totalBountyWei must be strictly positive');
  });
});
