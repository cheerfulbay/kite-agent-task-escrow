import { describe, it, expect } from 'vitest';
import { DeliverableDigestValidator, DeliverableArtifact } from '../src/deliverable-validator.js';

describe('DeliverableDigestValidator', () => {
  /** Representative JSON deliverable used to verify digest computation. */
  const fileA: DeliverableArtifact = {
    fileName: 'audit_report.json',
    mimeType: 'application/json',
    byteLength: 2048,
    contentDigest: '0x1111111111111111111111111111111111111111111111111111111111111111',
  };

  /** Second deliverable used to confirm multi-file composite hashing. */
  const fileB: DeliverableArtifact = {
    fileName: 'patch.sol',
    mimeType: 'text/plain',
    byteLength: 512,
    contentDigest: '0x2222222222222222222222222222222222222222222222222222222222222222',
  };

  it('computes empty composite digest as zero hash', () => {
    // An empty deliverable set must normalize to the zero 32-byte hash.
    expect(DeliverableDigestValidator.computeCompositeDigest([])).toBe('0x' + '0'.repeat(64));
  });

  it('computes deterministic digest and verifies match', () => {
    // Same inputs must yield the same composite digest and pass verification.
    const digest = DeliverableDigestValidator.computeCompositeDigest([fileA, fileB]);
    expect(digest.startsWith('0x')).toBe(true);
    expect(DeliverableDigestValidator.verifyMatch([fileA, fileB], digest)).toBe(true);

    // Mutating any artifact metadata (here, byteLength) must invalidate the match.
    const tampered = [{ ...fileA, byteLength: 2049 }, fileB];
    expect(DeliverableDigestValidator.verifyMatch(tampered, digest)).toBe(false);
  });
});
