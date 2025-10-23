import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

// Error codes
const ERR_NOT_AUTHORIZED = Cl.error(Cl.uint(100));
const ERR_PRODUCER_NOT_FOUND = Cl.error(Cl.uint(101));
const ERR_PRODUCER_ALREADY_EXISTS = Cl.error(Cl.uint(102));
const ERR_CERTIFICATION_NOT_FOUND = Cl.error(Cl.uint(103));
const ERR_CERTIFICATION_ALREADY_EXISTS = Cl.error(Cl.uint(104));
const ERR_CERTIFICATION_EXPIRED = Cl.error(Cl.uint(105));
const ERR_CERTIFICATION_REVOKED = Cl.error(Cl.uint(106));
const ERR_INVALID_CERTIFICATION_TYPE = Cl.error(Cl.uint(107));
const ERR_INVALID_EXPIRY_DATE = Cl.error(Cl.uint(108));

// Certification types
const CERT_TYPE_ORGANIC = 1;
const CERT_TYPE_FAIR_TRADE = 2;
const CERT_TYPE_BOTH = 3;

// Certification status
const STATUS_ACTIVE = 1;
const STATUS_REVOKED = 3;

describe("Certification Registry Smart Contract", () => {
  
  describe("Authorization Management", () => {
    
    it("allows contract owner to add authorized certifier", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents non-owner from adding authorized certifier", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet2)],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(100));
    });
    
    it("allows contract owner to remove authorized certifier", () => {
      // First add a certifier
      simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      // Then remove
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "remove-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("checks certifier authorization status correctly", () => {
      // Add certifier
      simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      // Check authorization
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "check-certifier-authorization",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeBool(true);
    });
    
  });
  
  describe("Producer Management", () => {
    
    beforeEach(() => {
      // Add wallet1 as authorized certifier for producer management tests
      simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
    });
    
    it("allows owner to register a new producer", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-001"),
          Cl.stringUtf8("Green Valley Farm"),
          Cl.stringUtf8("123 Farm Road, Organic County"),
          Cl.stringUtf8("contact@greenvalley.com")
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("allows authorized certifier to register a producer", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-002"),
          Cl.stringUtf8("Sunrise Organic"),
          Cl.stringUtf8("456 Field Lane, Fair Trade City"),
          Cl.stringUtf8("info@sunriseorganic.com")
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents unauthorized user from registering producer", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-003"),
          Cl.stringUtf8("Unauthorized Farm"),
          Cl.stringUtf8("789 Illegal St"),
          Cl.stringUtf8("bad@actor.com")
        ],
        wallet2
      );
      
      expect(result).toBeErr(Cl.uint(100));
    });
    
    it("prevents duplicate producer registration", () => {
      // Register first time
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-004"),
          Cl.stringUtf8("Duplicate Farm"),
          Cl.stringUtf8("111 Same Place"),
          Cl.stringUtf8("same@email.com")
        ],
        deployer
      );
      
      // Try to register again
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-004"),
          Cl.stringUtf8("Duplicate Farm 2"),
          Cl.stringUtf8("222 Different Place"),
          Cl.stringUtf8("different@email.com")
        ],
        deployer
      );
      
      expect(result).toBeErr(Cl.uint(102));
    });
    
    it("retrieves producer information correctly", () => {
      // Register producer
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-005"),
          Cl.stringUtf8("Test Farm"),
          Cl.stringUtf8("Test Location"),
          Cl.stringUtf8("test@farm.com")
        ],
        deployer
      );
      
      // Get producer
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "get-producer",
        [Cl.stringAscii("PROD-005")],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "name": Cl.stringUtf8("Test Farm"),
          "location": Cl.stringUtf8("Test Location"),
          "contact": Cl.stringUtf8("test@farm.com"),
          "registered-at": Cl.uint(simnet.blockHeight),
          "registered-by": Cl.principal(deployer),
          "active": Cl.bool(true)
        })
      );
    });
    
    it("allows authorized users to update producer information", () => {
      // Register producer
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-006"),
          Cl.stringUtf8("Old Name"),
          Cl.stringUtf8("Old Location"),
          Cl.stringUtf8("old@email.com")
        ],
        deployer
      );
      
      // Update producer
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "update-producer",
        [
          Cl.stringAscii("PROD-006"),
          Cl.stringUtf8("New Name"),
          Cl.stringUtf8("New Location"),
          Cl.stringUtf8("new@email.com")
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents updating non-existent producer", () => {
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "update-producer",
        [
          Cl.stringAscii("PROD-999"),
          Cl.stringUtf8("Name"),
          Cl.stringUtf8("Location"),
          Cl.stringUtf8("email@test.com")
        ],
        deployer
      );
      
      expect(result).toBeErr(Cl.uint(101));
    });
    
    it("allows owner to deactivate producer", () => {
      // Register producer
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-007"),
          Cl.stringUtf8("To Deactivate"),
          Cl.stringUtf8("Somewhere"),
          Cl.stringUtf8("deactivate@test.com")
        ],
        deployer
      );
      
      // Deactivate
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "deactivate-producer",
        [Cl.stringAscii("PROD-007")],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
  });
  
  describe("Certification Management", () => {
    
    beforeEach(() => {
      // Setup: Add authorized certifier and register producer
      simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-100"),
          Cl.stringUtf8("Certified Farm"),
          Cl.stringUtf8("Certification Test Location"),
          Cl.stringUtf8("certified@farm.com")
        ],
        deployer
      );
    });
    
    it("allows authorized certifier to issue organic certification", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-ORG-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("allows issuing fair-trade certification", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_FAIR_TRADE),
          Cl.stringAscii("CERT-FT-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("allows issuing combined organic and fair-trade certification", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_BOTH),
          Cl.stringAscii("CERT-BOTH-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("prevents issuing certification with invalid type", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(99), // Invalid type
          Cl.stringAscii("CERT-INVALID-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(107));
    });
    
    it("prevents issuing certification with invalid date range", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-DATE-INVALID"),
          Cl.uint(currentHeight + 1000),
          Cl.uint(currentHeight) // Expiry before issued
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(108));
    });
    
    it("prevents unauthorized user from issuing certification", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-UNAUTHORIZED"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet2 // Not authorized
      );
      
      expect(result).toBeErr(Cl.uint(100));
    });
    
    it("prevents issuing certification to non-existent producer", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-NONEXIST"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-NO-PROD"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(101));
    });
    
    it("prevents duplicate certification numbers", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue first certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-DUP-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Try to issue with same cert number
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_FAIR_TRADE),
          Cl.stringAscii("CERT-DUP-001"), // Duplicate
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(104));
    });
    
    it("retrieves certification details correctly", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-GET-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Get certification
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "get-certification",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "producer-id": Cl.stringAscii("PROD-100"),
          "cert-type": Cl.uint(CERT_TYPE_ORGANIC),
          "cert-number": Cl.stringAscii("CERT-GET-001"),
          "issued-date": Cl.uint(currentHeight),
          "expiry-date": Cl.uint(currentHeight + 1000),
          "issuer": Cl.principal(wallet1),
          "status": Cl.uint(STATUS_ACTIVE),
          "revocation-reason": Cl.none(),
          "revoked-at": Cl.none(),
          "revoked-by": Cl.none()
        })
      );
    });
    
    it("retrieves certification by certification number", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_FAIR_TRADE),
          Cl.stringAscii("CERT-LOOKUP-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        deployer
      );
      
      // Get by cert number
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "get-certification-by-number",
        [Cl.stringAscii("CERT-LOOKUP-001")],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "producer-id": Cl.stringAscii("PROD-100"),
          "cert-type": Cl.uint(CERT_TYPE_FAIR_TRADE),
          "cert-number": Cl.stringAscii("CERT-LOOKUP-001"),
          "issued-date": Cl.uint(currentHeight),
          "expiry-date": Cl.uint(currentHeight + 1000),
          "issuer": Cl.principal(deployer),
          "status": Cl.uint(STATUS_ACTIVE),
          "revocation-reason": Cl.none(),
          "revoked-at": Cl.none(),
          "revoked-by": Cl.none()
        })
      );
    });
    
    it("allows revoking an active certification", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-REVOKE-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Revoke certification
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "revoke-certification",
        [
          Cl.uint(1),
          Cl.stringUtf8("Failed audit inspection")
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents revoking already revoked certification", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue and revoke
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-DOUBLE-REVOKE"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      simnet.callPublicFn(
        "certification-registry",
        "revoke-certification",
        [
          Cl.uint(1),
          Cl.stringUtf8("First revocation")
        ],
        wallet1
      );
      
      // Try to revoke again
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "revoke-certification",
        [
          Cl.uint(1),
          Cl.stringUtf8("Second revocation attempt")
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(106));
    });
    
    it("allows renewing active certification", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-RENEW-001"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Renew certification
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "renew-certification",
        [
          Cl.uint(1),
          Cl.uint(currentHeight + 2000)
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents renewing with earlier expiry date", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-BAD-RENEW"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Try to renew with earlier date
      const { result } = simnet.callPublicFn(
        "certification-registry",
        "renew-certification",
        [
          Cl.uint(1),
          Cl.uint(currentHeight + 500) // Earlier than current expiry
        ],
        deployer
      );
      
      expect(result).toBeErr(Cl.uint(108));
    });
    
    it("validates certification correctly", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue certification
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-VALID-CHECK"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Check if valid
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "is-certification-valid",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeBool(true);
    });
    
    it("returns false for revoked certification validation", () => {
      const currentHeight = simnet.blockHeight;
      
      // Issue and revoke
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-100"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-INVALID-CHECK"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      simnet.callPublicFn(
        "certification-registry",
        "revoke-certification",
        [
          Cl.uint(1),
          Cl.stringUtf8("Revocation for test")
        ],
        wallet1
      );
      
      // Check if valid
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "is-certification-valid",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeBool(false);
    });
    
  });
  
  describe("Read-Only Functions", () => {
    
    it("returns certification count correctly", () => {
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "get-certification-count",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(0));
    });
    
    it("returns producer count correctly", () => {
      const { result } = simnet.callReadOnlyFn(
        "certification-registry",
        "get-producer-count",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(0));
    });
    
    it("increments counts after operations", () => {
      // Add certifier and register producer
      simnet.callPublicFn(
        "certification-registry",
        "add-authorized-certifier",
        [Cl.principal(wallet1)],
        deployer
      );
      
      simnet.callPublicFn(
        "certification-registry",
        "register-producer",
        [
          Cl.stringAscii("PROD-COUNT-1"),
          Cl.stringUtf8("Count Test Farm"),
          Cl.stringUtf8("Location"),
          Cl.stringUtf8("email@test.com")
        ],
        wallet1
      );
      
      const currentHeight = simnet.blockHeight;
      simnet.callPublicFn(
        "certification-registry",
        "issue-certification",
        [
          Cl.stringAscii("PROD-COUNT-1"),
          Cl.uint(CERT_TYPE_ORGANIC),
          Cl.stringAscii("CERT-COUNT-1"),
          Cl.uint(currentHeight),
          Cl.uint(currentHeight + 1000)
        ],
        wallet1
      );
      
      // Check counts
      const producerCount = simnet.callReadOnlyFn(
        "certification-registry",
        "get-producer-count",
        [],
        deployer
      );
      
      const certCount = simnet.callReadOnlyFn(
        "certification-registry",
        "get-certification-count",
        [],
        deployer
      );
      
      expect(producerCount.result).toBeOk(Cl.uint(1));
      expect(certCount.result).toBeOk(Cl.uint(1));
    });
    
  });
  
});
