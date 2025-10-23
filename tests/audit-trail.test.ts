
import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

// Error codes
const ERR_NOT_AUTHORIZED = Cl.error(Cl.uint(200));
const ERR_AUDIT_NOT_FOUND = Cl.error(Cl.uint(201));
const ERR_INVALID_AUDIT_TYPE = Cl.error(Cl.uint(202));
const ERR_INVALID_RESULT = Cl.error(Cl.uint(203));

// Audit types
const AUDIT_TYPE_INITIAL = 1;
const AUDIT_TYPE_PERIODIC = 2;
const AUDIT_TYPE_SURPRISE = 3;
const AUDIT_TYPE_RENEWAL = 4;
const AUDIT_TYPE_COMPLAINT = 5;

// Audit results
const RESULT_PASSED = 1;
const RESULT_PASSED_WITH_MINOR_NC = 2;
const RESULT_FAILED = 3;
const RESULT_PENDING = 4;

// Compliance status
const COMPLIANCE_COMPLIANT = 1;
const COMPLIANCE_MINOR_ISSUES = 2;
const COMPLIANCE_MAJOR_ISSUES = 3;
const COMPLIANCE_NON_COMPLIANT = 4;

describe("Audit Trail Smart Contract", () => {
  
  describe("Authorization Management", () => {
    
    it("allows contract owner to add authorized auditor", () => {
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Organic Certification Body")
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents non-owner from adding authorized auditor", () => {
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet2),
          Cl.stringUtf8("Fake Organization")
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(200));
    });
    
    it("allows contract owner to remove authorized auditor", () => {
      // First add an auditor
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Test Organization")
        ],
        deployer
      );
      
      // Then remove
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "remove-authorized-auditor",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("checks auditor authorization status correctly", () => {
      // Add auditor
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Certification Agency")
        ],
        deployer
      );
      
      // Check authorization
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "check-auditor-authorization",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeBool(true);
    });
    
    it("retrieves auditor information correctly", () => {
      // Add auditor
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Global Audit Agency")
        ],
        deployer
      );
      
      const currentHeight = simnet.blockHeight;
      
      // Get auditor info
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "get-auditor-info",
        [Cl.principal(wallet1)],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "authorized": Cl.bool(true),
          "authorized-at": Cl.uint(currentHeight),
          "organization": Cl.stringUtf8("Global Audit Agency")
        })
      );
    });
    
  });
  
  describe("Audit Management", () => {
    
    beforeEach(() => {
      // Add wallet1 as authorized auditor for audit tests
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Test Audit Organization")
        ],
        deployer
      );
    });
    
    it("allows authorized auditor to submit initial audit", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-001"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("All requirements met. Farm complies with organic standards.")
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("allows submitting periodic audit", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-002"),
          Cl.uint(AUDIT_TYPE_PERIODIC),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED_WITH_MINOR_NC),
          Cl.stringUtf8("Minor issues found in documentation. Corrective actions needed.")
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("allows submitting surprise audit", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-003"),
          Cl.uint(AUDIT_TYPE_SURPRISE),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_FAILED),
          Cl.stringUtf8("Critical violations detected. Immediate action required.")
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
    it("prevents unauthorized user from submitting audit", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-004"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Unauthorized audit attempt")
        ],
        wallet2 // Not authorized
      );
      
      expect(result).toBeErr(Cl.uint(200));
    });
    
    it("prevents submitting audit with invalid type", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-005"),
          Cl.uint(99), // Invalid type
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Invalid audit type test")
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(202));
    });
    
    it("prevents submitting audit with invalid result", () => {
      const currentHeight = simnet.blockHeight;
      
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-006"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(99), // Invalid result
          Cl.stringUtf8("Invalid result test")
        ],
        wallet1
      );
      
      expect(result).toBeErr(Cl.uint(203));
    });
    
    it("retrieves audit details correctly", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-007"),
          Cl.uint(AUDIT_TYPE_RENEWAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Renewal audit passed successfully")
        ],
        wallet1
      );
      
      // Get audit
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "get-audit",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "producer-id": Cl.stringAscii("PROD-007"),
          "audit-type": Cl.uint(AUDIT_TYPE_RENEWAL),
          "audit-date": Cl.uint(currentHeight),
          "auditor": Cl.principal(wallet1),
          "result": Cl.uint(RESULT_PASSED),
          "findings": Cl.stringUtf8("Renewal audit passed successfully"),
          "corrective-actions": Cl.none(),
          "follow-up-date": Cl.none(),
          "completed-at": Cl.none()
        })
      );
    });
    
    it("allows adding corrective actions to audit", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-008"),
          Cl.uint(AUDIT_TYPE_PERIODIC),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED_WITH_MINOR_NC),
          Cl.stringUtf8("Minor documentation issues found")
        ],
        wallet1
      );
      
      // Add corrective actions
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "add-corrective-actions",
        [
          Cl.uint(1),
          Cl.stringUtf8("Update documentation and provide training to staff"),
          Cl.uint(currentHeight + 100)
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents unauthorized user from adding corrective actions", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-009"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PENDING),
          Cl.stringUtf8("Test audit")
        ],
        wallet1
      );
      
      // Try to add corrective actions as unauthorized user
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "add-corrective-actions",
        [
          Cl.uint(1),
          Cl.stringUtf8("Unauthorized actions"),
          Cl.uint(currentHeight + 100)
        ],
        wallet2 // Not authorized
      );
      
      expect(result).toBeErr(Cl.uint(200));
    });
    
    it("allows auditor to complete their own audit", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-010"),
          Cl.uint(AUDIT_TYPE_COMPLAINT),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Complaint investigation completed")
        ],
        wallet1
      );
      
      // Complete audit
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "complete-audit",
        [Cl.uint(1)],
        wallet1 // Original auditor
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("allows contract owner to complete any audit", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit by wallet1
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-011"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Test audit by auditor")
        ],
        wallet1
      );
      
      // Complete audit as owner
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "complete-audit",
        [Cl.uint(1)],
        deployer // Contract owner
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents unauthorized user from completing audit", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit by wallet1
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-012"),
          Cl.uint(AUDIT_TYPE_PERIODIC),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Test audit")
        ],
        wallet1
      );
      
      // Try to complete audit as unauthorized user
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "complete-audit",
        [Cl.uint(1)],
        wallet2 // Not the auditor and not owner
      );
      
      expect(result).toBeErr(Cl.uint(200));
    });
    
    it("checks if audit is completed correctly", () => {
      const currentHeight = simnet.blockHeight;
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-013"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Test completion check")
        ],
        wallet1
      );
      
      // Check before completion
      let result1 = simnet.callReadOnlyFn(
        "audit-trail",
        "is-audit-completed",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result1.result).toBeBool(false);
      
      // Complete audit
      simnet.callPublicFn(
        "audit-trail",
        "complete-audit",
        [Cl.uint(1)],
        wallet1
      );
      
      // Check after completion
      let result2 = simnet.callReadOnlyFn(
        "audit-trail",
        "is-audit-completed",
        [Cl.uint(1)],
        deployer
      );
      
      expect(result2.result).toBeBool(true);
    });
    
  });
  
  describe("Compliance Management", () => {
    
    beforeEach(() => {
      // Add wallet1 as authorized auditor
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Compliance Agency")
        ],
        deployer
      );
    });
    
    it("allows updating producer compliance status", () => {
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "update-compliance-status",
        [
          Cl.stringAscii("PROD-COMP-001"),
          Cl.uint(COMPLIANCE_COMPLIANT),
          Cl.stringUtf8("Producer fully compliant with all requirements")
        ],
        wallet1
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("allows contract owner to update compliance status", () => {
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "update-compliance-status",
        [
          Cl.stringAscii("PROD-COMP-002"),
          Cl.uint(COMPLIANCE_MINOR_ISSUES),
          Cl.stringUtf8("Minor documentation issues identified")
        ],
        deployer
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });
    
    it("prevents unauthorized user from updating compliance", () => {
      const { result } = simnet.callPublicFn(
        "audit-trail",
        "update-compliance-status",
        [
          Cl.stringAscii("PROD-COMP-003"),
          Cl.uint(COMPLIANCE_COMPLIANT),
          Cl.stringUtf8("Unauthorized attempt")
        ],
        wallet2 // Not authorized
      );
      
      expect(result).toBeErr(Cl.uint(200));
    });
    
    it("retrieves compliance status correctly", () => {
      // Update compliance
      simnet.callPublicFn(
        "audit-trail",
        "update-compliance-status",
        [
          Cl.stringAscii("PROD-COMP-004"),
          Cl.uint(COMPLIANCE_MAJOR_ISSUES),
          Cl.stringUtf8("Significant improvements needed")
        ],
        wallet1
      );
      
      const currentHeight = simnet.blockHeight;
      
      // Get compliance status
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "get-compliance-status",
        [Cl.stringAscii("PROD-COMP-004")],
        deployer
      );
      
      expect(result).toBeSome(
        Cl.tuple({
          "status": Cl.uint(COMPLIANCE_MAJOR_ISSUES),
          "last-updated": Cl.uint(currentHeight),
          "updated-by": Cl.principal(wallet1),
          "notes": Cl.stringUtf8("Significant improvements needed")
        })
      );
    });
    
  });
  
  describe("Read-Only Functions", () => {
    
    it("returns audit count correctly", () => {
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "get-audit-count",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(0));
    });
    
    it("increments audit count after submission", () => {
      const currentHeight = simnet.blockHeight;
      
      // Add auditor
      simnet.callPublicFn(
        "audit-trail",
        "add-authorized-auditor",
        [
          Cl.principal(wallet1),
          Cl.stringUtf8("Test Agency")
        ],
        deployer
      );
      
      // Submit audit
      simnet.callPublicFn(
        "audit-trail",
        "submit-audit",
        [
          Cl.stringAscii("PROD-COUNT-TEST"),
          Cl.uint(AUDIT_TYPE_INITIAL),
          Cl.uint(currentHeight),
          Cl.uint(RESULT_PASSED),
          Cl.stringUtf8("Count test audit")
        ],
        wallet1
      );
      
      // Check count
      const { result } = simnet.callReadOnlyFn(
        "audit-trail",
        "get-audit-count",
        [],
        deployer
      );
      
      expect(result).toBeOk(Cl.uint(1));
    });
    
  });
  
});
