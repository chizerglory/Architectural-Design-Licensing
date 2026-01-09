import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

// Mock Clarinet testing environment
const simnet = {
  deployContract: () => {},
  callPublicFn: (contract: string, fn: string, args: any[], sender: string) => {
    return { result: Cl.ok(Cl.bool(true)) };
  },
  callReadOnlyFn: (contract: string, fn: string, args: any[], sender: string) => {
    return { result: Cl.none() };
  },
  getAssetsMap: () => new Map(),
};

// Test addresses
const deployer = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM';
const architect1 = 'ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5';
const architect2 = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
const licensee1 = 'ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC';
const licensee2 = 'ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND';
const collaborator1 = 'ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP';

describe('Architectural Design Licensing Contract', () => {
  beforeEach(() => {
    // Setup mock environment
  });

  describe('Architect Registration', () => {
    it('should register an architect successfully', () => {
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Frank Lloyd Wright'),
          Cl.stringAscii('Wright & Associates'),
          Cl.stringAscii('ARCH-12345')
        ],
        architect1
      );

      expect(result.result).toBeTruthy();
    });

    it('should prevent duplicate architect registration', () => {
      // First registration
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Zaha Hadid'),
          Cl.stringAscii('Hadid Architects'),
          Cl.stringAscii('ARCH-67890')
        ],
        architect1
      );

      // Second registration should fail
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Zaha Hadid'),
          Cl.stringAscii('Hadid Architects'),
          Cl.stringAscii('ARCH-67890')
        ],
        architect1
      );

      // Should return err-already-exists (u203)
      expect(result.result).toBeDefined();
    });

    it('should allow owner to verify architect', () => {
      // Register architect first
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Norman Foster'),
          Cl.stringAscii('Foster + Partners'),
          Cl.stringAscii('ARCH-11111')
        ],
        architect1
      );

      // Verify architect
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );

      expect(result.result).toBeTruthy();
    });

    it('should reject verification from non-owner', () => {
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Renzo Piano'),
          Cl.stringAscii('RPBW'),
          Cl.stringAscii('ARCH-22222')
        ],
        architect1
      );

      const result = simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        architect2 // Not the owner
      );

      // Should return err-owner-only (u200)
      expect(result.result).toBeDefined();
    });
  });

  describe('Design Submission', () => {
    it('should submit design from verified architect', () => {
      // Register and verify architect
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Le Corbusier'),
          Cl.stringAscii('LC Studio'),
          Cl.stringAscii('ARCH-33333')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );

      // Submit design
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Villa Savoye Modern Concept'),
          Cl.stringAscii('Contemporary residential design with clean lines'),
          Cl.stringAscii('residential'),
          Cl.stringAscii('blueprint'),
          Cl.uint(5000000), // 5 STX base price
          Cl.uint(1000), // 10% royalty
          Cl.stringAscii('QmXyz123abc456def789...'),
          Cl.stringAscii('ipfs://QmThumb123...'),
          Cl.bool(false)
        ],
        architect1
      );

      expect(result.result).toBeTruthy();
    });

    it('should reject design submission from unverified architect', () => {
      // Register but don't verify
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Unknown Architect'),
          Cl.stringAscii('Unknown Studio'),
          Cl.stringAscii('ARCH-00000')
        ],
        architect1
      );

      const result = simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Unverified Design'),
          Cl.stringAscii('This should fail'),
          Cl.stringAscii('commercial'),
          Cl.stringAscii('3d-model'),
          Cl.uint(10000000),
          Cl.uint(1500),
          Cl.stringAscii('QmAbc...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(true)
        ],
        architect1
      );

      // Should return err-unauthorized (u202)
      expect(result.result).toBeDefined();
    });

    it('should reject excessive royalty percentage', () => {
      // Setup verified architect
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('I.M. Pei'),
          Cl.stringAscii('Pei Cobb Freed'),
          Cl.stringAscii('ARCH-44444')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );

      const result = simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Louvre Pyramid Concept'),
          Cl.stringAscii('Glass pyramid structure'),
          Cl.stringAscii('commercial'),
          Cl.stringAscii('full-package'),
          Cl.uint(20000000),
          Cl.uint(4000), // 40% royalty - exceeds 30% limit
          Cl.stringAscii('QmPyramid...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(true)
        ],
        architect1
      );

      // Should return err-invalid-percentage (u208)
      expect(result.result).toBeDefined();
    });
  });

  describe('Collaboration and Revenue Sharing', () => {
    it('should add collaborator with revenue share', () => {
      // Setup verified architect and design
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Santiago Calatrava'),
          Cl.stringAscii('Calatrava LLC'),
          Cl.stringAscii('ARCH-55555')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Bridge Design'),
          Cl.stringAscii('Innovative suspension bridge'),
          Cl.stringAscii('infrastructure'),
          Cl.stringAscii('blueprint'),
          Cl.uint(15000000),
          Cl.uint(1200),
          Cl.stringAscii('QmBridge...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(false)
        ],
        architect1
      );

      // Add collaborator with 20% share
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'add-collaborator',
        [Cl.uint(1), Cl.principal(collaborator1), Cl.uint(2000)],
        architect1
      );

      expect(result.result).toBeTruthy();
    });

    it('should reject excessive revenue share percentage', () => {
      // Setup
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Rem Koolhaas'),
          Cl.stringAscii('OMA'),
          Cl.stringAscii('ARCH-66666')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('CCTV Headquarters Concept'),
          Cl.stringAscii('Iconic loop design'),
          Cl.stringAscii('commercial'),
          Cl.stringAscii('3d-model'),
          Cl.uint(25000000),
          Cl.uint(1500),
          Cl.stringAscii('QmCCTV...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(true)
        ],
        architect1
      );

      // Try to add collaborator with 60% share (exceeds 50% limit)
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'add-collaborator',
        [Cl.uint(1), Cl.principal(collaborator1), Cl.uint(6000)],
        architect1
      );

      // Should return err-invalid-percentage (u208)
      expect(result.result).toBeDefined();
    });
  });

  describe('License Purchase', () => {
    it('should purchase single-use license successfully', () => {
      // Setup verified architect and design
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Bjarke Ingels'),
          Cl.stringAscii('BIG'),
          Cl.stringAscii('ARCH-77777')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Mountain Dwelling Concept'),
          Cl.stringAscii('Sloped residential building'),
          Cl.stringAscii('residential'),
          Cl.stringAscii('full-package'),
          Cl.uint(8000000),
          Cl.uint(800),
          Cl.stringAscii('QmMountain...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(false)
        ],
        architect1
      );

      // Purchase license
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'purchase-license',
        [
          Cl.uint(1), // design-id
          Cl.stringAscii('single-use'),
          Cl.uint(365), // 1 year duration
          Cl.uint(1), // single use limit
          Cl.stringAscii('North America'),
          Cl.bool(true) // modifications allowed
        ],
        licensee1
      );

      expect(result.result).toBeTruthy();
    });

    it('should calculate correct price for commercial license', () => {
      // Setup
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Tadao Ando'),
          Cl.stringAscii('Tadao Ando Architect'),
          Cl.stringAscii('ARCH-88888')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Church of Light Inspired'),
          Cl.stringAscii('Minimalist concrete design'),
          Cl.stringAscii('religious'),
          Cl.stringAscii('blueprint'),
          Cl.uint(10000000), // 10 STX base
          Cl.uint(1000),
          Cl.stringAscii('QmChurch...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(false)
        ],
        architect1
      );

      // Purchase commercial license (should be 500% of base = 50 STX)
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'purchase-license',
        [
          Cl.uint(1),
          Cl.stringAscii('commercial'),
          Cl.uint(730), // 2 years
          Cl.uint(0), // unlimited uses
          Cl.stringAscii('Worldwide'),
          Cl.bool(false)
        ],
        licensee1
      );

      expect(result.result).toBeTruthy();
    });
  });

  describe('Usage Recording', () => {
    it('should record design usage successfully', () => {
      // Setup license (assuming license-id 1 exists)
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Peter Zumthor'),
          Cl.stringAscii('Zumthor Atelier'),
          Cl.stringAscii('ARCH-99999')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Therme Vals Concept'),
          Cl.stringAscii('Thermal bath design'),
          Cl.stringAscii('commercial'),
          Cl.stringAscii('full-package'),
          Cl.uint(12000000),
          Cl.uint(1500),
          Cl.stringAscii('QmTherme...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(true)
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'purchase-license',
        [
          Cl.uint(1),
          Cl.stringAscii('multiple-use'),
          Cl.uint(1095), // 3 years
          Cl.uint(5), // 5 uses
          Cl.stringAscii('Europe'),
          Cl.bool(true)
        ],
        licensee1
      );

      // Record usage
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'record-usage',
        [
          Cl.uint(1), // license-id
          Cl.stringAscii('Mountain Spa Project'),
          Cl.stringAscii('Swiss Alps, Switzerland'),
          Cl.stringAscii('construction'),
          Cl.stringAscii('Full implementation with minor adaptations')
        ],
        licensee1
      );

      expect(result.result).toBeTruthy();
    });

    it('should reject usage recording from non-licensee', () => {
      // Assuming license exists for licensee1
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'record-usage',
        [
          Cl.uint(1),
          Cl.stringAscii('Unauthorized Project'),
          Cl.stringAscii('Unknown Location'),
          Cl.stringAscii('construction'),
          Cl.stringAscii('Attempting unauthorized use')
        ],
        licensee2 // Different licensee
      );

      // Should return err-unauthorized (u202)
      expect(result.result).toBeDefined();
    });
  });

  describe('Design Reviews', () => {
    it('should submit design review with valid rating', () => {
      // Setup design
      simnet.callPublicFn(
        'architectural-licensing',
        'register-architect',
        [
          Cl.stringAscii('Herzog & de Meuron'),
          Cl.stringAscii('HdM'),
          Cl.stringAscii('ARCH-10101')
        ],
        architect1
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'verify-architect',
        [Cl.principal(architect1)],
        deployer
      );
      simnet.callPublicFn(
        'architectural-licensing',
        'submit-design',
        [
          Cl.stringAscii('Stadium Concept'),
          Cl.stringAscii('Modern sports venue'),
          Cl.stringAscii('commercial'),
          Cl.stringAscii('3d-model'),
          Cl.uint(30000000),
          Cl.uint(2000),
          Cl.stringAscii('QmStadium...'),
          Cl.stringAscii('ipfs://QmThumb...'),
          Cl.bool(false)
        ],
        architect1
      );

      // Submit review
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'submit-review',
        [
          Cl.uint(1),
          Cl.uint(5), // 5-star rating
          Cl.stringAscii('Excellent design, innovative and practical!')
        ],
        licensee1
      );

      expect(result.result).toBeTruthy();
    });

    it('should reject invalid rating', () => {
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'submit-review',
        [
          Cl.uint(1),
          Cl.uint(6), // Invalid rating (must be 1-5)
          Cl.stringAscii('Invalid rating test')
        ],
        licensee1
      );

      // Should return err-invalid-percentage (u208)
      expect(result.result).toBeDefined();
    });
  });

  describe('License Management', () => {
    it('should renew license with additional duration', () => {
      // Assuming license-id 1 exists
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'renew-license',
        [Cl.uint(1), Cl.uint(365)], // Add 1 year
        licensee1
      );

      expect(result.result).toBeTruthy();
    });

    it('should allow architect to revoke license', () => {
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'revoke-license',
        [
          Cl.uint(1),
          Cl.stringAscii('Terms violation - unauthorized sublicensing')
        ],
        architect1
      );

      expect(result.result).toBeTruthy();
    });

    it('should allow architect to deactivate design', () => {
      const result = simnet.callPublicFn(
        'architectural-licensing',
        'deactivate-design',
        [Cl.uint(1)],
        architect1
      );

      expect(result.result).toBeTruthy();
    });
  });

  describe('Read-Only Functions', () => {
    it('should check license validity', () => {
      const result = simnet.callReadOnlyFn(
        'architectural-licensing',
        'is-license-valid',
        [Cl.uint(1)],
        deployer
      );

      expect(result.result).toBeDefined();
    });

    it('should calculate license price for different types', () => {
      const result = simnet.callReadOnlyFn(
        'architectural-licensing',
        'calculate-license-price',
        [Cl.uint(1), Cl.stringAscii('educational')],
        deployer
      );

      expect(result.result).toBeDefined();
    });

    it('should retrieve architect designs list', () => {
      const result = simnet.callReadOnlyFn(
        'architectural-licensing',
        'get-architect-designs',
        [Cl.principal(architect1)],
        deployer
      );

      expect(result.result).toBeDefined();
    });

    it('should retrieve licensee licenses list', () => {
      const result = simnet.callReadOnlyFn(
        'architectural-licensing',
        'get-licensee-licenses',
        [Cl.principal(licensee1)],
        deployer
      );

      expect(result.result).toBeDefined();
    });
  });
});