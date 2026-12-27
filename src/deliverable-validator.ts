import { type Hex, hexToBytes, toHex, encodePacked, keccak256 } from 'viem';

export interface DeliverableArtifact {
  fileName: string;
  mimeType: string;
  byteLength: number;
  contentDigest: Hex;
}

const BYTES32_REGEX = /^0x[0-9a-fA-F]{64}$/;

/**
 * DeliverableDigestValidator
 * Calculates and anchors deterministic composite cryptographic fingerprints for complex agent artifacts
 */
export class DeliverableDigestValidator {
  private static assertValidArtifact(artifact: DeliverableArtifact): void {
    if (!artifact || typeof artifact !== 'object') {
      throw new TypeError('Deliverable artifact must be an object');
    }
    if (typeof artifact.fileName !== 'string' || artifact.fileName.length === 0) {
      throw new TypeError('Deliverable artifact fileName must be a non-empty string');
    }
    if (typeof artifact.mimeType !== 'string' || artifact.mimeType.length === 0) {
      throw new TypeError('Deliverable artifact mimeType must be a non-empty string');
    }
    if (
      typeof artifact.byteLength !== 'number' ||
      !Number.isSafeInteger(artifact.byteLength) ||
      artifact.byteLength < 0
    ) {
      throw new RangeError('Deliverable artifact byteLength must be a non-negative safe integer');
    }
    if (typeof artifact.contentDigest !== 'string' || !BYTES32_REGEX.test(artifact.contentDigest)) {
      throw new TypeError('Deliverable artifact contentDigest must be a 32-byte hex string');
    }
  }

  public static computeCompositeDigest(artifacts: DeliverableArtifact[]): Hex {
    if (!Array.isArray(artifacts)) {
      throw new TypeError('artifacts must be an array');
    }

    if (artifacts.length === 0) {
      return ('0x' + '0'.repeat(64)) as Hex;
    }

    for (const artifact of artifacts) {
      this.assertValidArtifact(artifact);
    }

    // Hash each artifact deterministically using keccak256
    const artifactHashes: Hex[] = artifacts.map((a) =>
      keccak256(
        encodePacked(
          ['string', 'string', 'uint256', 'bytes32'],
          [a.fileName, a.mimeType, BigInt(a.byteLength), a.contentDigest]
        )
      )
    );

    // Combine individual hashes into root composite hash
    let rolling = artifactHashes[0];
    for (let i = 1; i < artifactHashes.length; i++) {
      rolling = keccak256(encodePacked(['bytes32', 'bytes32'], [rolling, artifactHashes[i]]));
    }

    return rolling;
  }

  public static verifyMatch(artifacts: DeliverableArtifact[], expectedDigest: Hex): boolean {
    if (typeof expectedDigest !== 'string' || !BYTES32_REGEX.test(expectedDigest)) {
      return false;
    }

    const actual = this.computeCompositeDigest(artifacts);
    return actual.toLowerCase() === expectedDigest.toLowerCase();
  }
}
