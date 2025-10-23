;; Audit Trail Smart Contract
;; Records all audit activities immutably for organic and fair-trade certifications
;; Provides transparent and tamper-proof audit history

;; ============================================
;; Constants
;; ============================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-AUDIT-NOT-FOUND (err u201))
(define-constant ERR-INVALID-AUDIT-TYPE (err u202))
(define-constant ERR-INVALID-RESULT (err u203))
(define-constant ERR-PRODUCER-NOT-FOUND (err u204))
(define-constant ERR-AUDIT-ALREADY-EXISTS (err u205))

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; Audit types
(define-constant AUDIT-TYPE-INITIAL u1)
(define-constant AUDIT-TYPE-PERIODIC u2)
(define-constant AUDIT-TYPE-SURPRISE u3)
(define-constant AUDIT-TYPE-RENEWAL u4)
(define-constant AUDIT-TYPE-COMPLAINT u5)

;; Audit results
(define-constant RESULT-PASSED u1)
(define-constant RESULT-PASSED-WITH-MINOR-NC u2) ;; NC = Non-Conformity
(define-constant RESULT-FAILED u3)
(define-constant RESULT-PENDING u4)

;; Compliance status
(define-constant COMPLIANCE-COMPLIANT u1)
(define-constant COMPLIANCE-MINOR-ISSUES u2)
(define-constant COMPLIANCE-MAJOR-ISSUES u3)
(define-constant COMPLIANCE-NON-COMPLIANT u4)

;; ============================================
;; Data Variables
;; ============================================

;; Counter for audit IDs
(define-data-var audit-id-nonce uint u0)

;; ============================================
;; Data Maps
;; ============================================

;; Audit records
;; Maps audit-id -> audit details
(define-map audits
  { audit-id: uint }
  {
    producer-id: (string-ascii 50),
    audit-type: uint,
    audit-date: uint,
    auditor: principal,
    result: uint,
    findings: (string-utf8 500),
    corrective-actions: (optional (string-utf8 500)),
    follow-up-date: (optional uint),
    completed-at: (optional uint)
  }
)

;; Maps producer-id to list of audit IDs
(define-map producer-audits
  { producer-id: (string-ascii 50) }
  { audit-ids: (list 100 uint) }
)

;; Compliance status for each producer
(define-map producer-compliance
  { producer-id: (string-ascii 50) }
  {
    status: uint,
    last-updated: uint,
    updated-by: principal,
    notes: (string-utf8 300)
  }
)

;; Authorized auditors (addresses that can submit audits)
(define-map authorized-auditors
  { auditor: principal }
  { authorized: bool, authorized-at: uint, organization: (string-utf8 100) }
)

;; ============================================
;; Private Functions
;; ============================================

;; Check if caller is contract owner
(define-private (is-contract-owner)
  (is-eq tx-sender CONTRACT-OWNER)
)

;; Check if caller is an authorized auditor
(define-private (is-authorized-auditor (auditor principal))
  (default-to false
    (get authorized (map-get? authorized-auditors { auditor: auditor }))
  )
)

;; Validate audit type
(define-private (is-valid-audit-type (audit-type uint))
  (or
    (is-eq audit-type AUDIT-TYPE-INITIAL)
    (or
      (is-eq audit-type AUDIT-TYPE-PERIODIC)
      (or
        (is-eq audit-type AUDIT-TYPE-SURPRISE)
        (or
          (is-eq audit-type AUDIT-TYPE-RENEWAL)
          (is-eq audit-type AUDIT-TYPE-COMPLAINT)
        )
      )
    )
  )
)

;; Validate audit result
(define-private (is-valid-result (result uint))
  (or
    (is-eq result RESULT-PASSED)
    (or
      (is-eq result RESULT-PASSED-WITH-MINOR-NC)
      (or
        (is-eq result RESULT-FAILED)
        (is-eq result RESULT-PENDING)
      )
    )
  )
)

;; Validate compliance status
(define-private (is-valid-compliance-status (status uint))
  (or
    (is-eq status COMPLIANCE-COMPLIANT)
    (or
      (is-eq status COMPLIANCE-MINOR-ISSUES)
      (or
        (is-eq status COMPLIANCE-MAJOR-ISSUES)
        (is-eq status COMPLIANCE-NON-COMPLIANT)
      )
    )
  )
)

;; ============================================
;; Public Functions - Authorization Management
;; ============================================

;; Add an authorized auditor (only contract owner)
(define-public (add-authorized-auditor
  (auditor principal)
  (organization (string-utf8 100))
)
  (let
    (
      (current-height stacks-block-height)
    )
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-auditors
      { auditor: auditor }
      {
        authorized: true,
        authorized-at: current-height,
        organization: organization
      }
    ))
  )
)

;; Remove an authorized auditor (only contract owner)
(define-public (remove-authorized-auditor (auditor principal))
  (let
    (
      (current-height stacks-block-height)
      (auditor-info (unwrap! (map-get? authorized-auditors { auditor: auditor }) ERR-AUDIT-NOT-FOUND))
    )
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-auditors
      { auditor: auditor }
      (merge auditor-info { authorized: false })
    ))
  )
)

;; ============================================
;; Public Functions - Audit Management
;; ============================================

;; Submit a new audit
;; @param producer-id: Producer being audited
;; @param audit-type: Type of audit being performed
;; @param audit-date: Date of audit (block height)
;; @param result: Audit result
;; @param findings: Audit findings description
;; @returns: (response uint uint) - Audit ID or error code
(define-public (submit-audit
  (producer-id (string-ascii 50))
  (audit-type uint)
  (audit-date uint)
  (result uint)
  (findings (string-utf8 500))
)
  (let
    (
      (new-audit-id (+ (var-get audit-id-nonce) u1))
      (producer-audit-list (default-to
        { audit-ids: (list) }
        (map-get? producer-audits { producer-id: producer-id })
      ))
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-auditor tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Validate audit type
    (asserts! (is-valid-audit-type audit-type) ERR-INVALID-AUDIT-TYPE)
    
    ;; Validate result
    (asserts! (is-valid-result result) ERR-INVALID-RESULT)
    
    ;; Create audit record
    (map-set audits
      { audit-id: new-audit-id }
      {
        producer-id: producer-id,
        audit-type: audit-type,
        audit-date: audit-date,
        auditor: tx-sender,
        result: result,
        findings: findings,
        corrective-actions: none,
        follow-up-date: none,
        completed-at: none
      }
    )
    
    ;; Add to producer's audit list
    (map-set producer-audits
      { producer-id: producer-id }
      { audit-ids: (unwrap-panic (as-max-len? (append (get audit-ids producer-audit-list) new-audit-id) u100)) }
    )
    
    ;; Increment nonce
    (var-set audit-id-nonce new-audit-id)
    
    (ok new-audit-id)
  )
)

;; Add corrective actions to an audit
;; @param audit-id: Audit to update
;; @param corrective-actions: Corrective actions taken
;; @param follow-up-date: Date for follow-up audit
;; @returns: (response bool uint) - Success or error code
(define-public (add-corrective-actions
  (audit-id uint)
  (corrective-actions (string-utf8 500))
  (follow-up-date uint)
)
  (let
    (
      (audit (unwrap! (map-get? audits { audit-id: audit-id }) ERR-AUDIT-NOT-FOUND))
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-auditor tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Update audit with corrective actions
    (ok (map-set audits
      { audit-id: audit-id }
      (merge audit {
        corrective-actions: (some corrective-actions),
        follow-up-date: (some follow-up-date)
      })
    ))
  )
)

;; Complete an audit (mark as completed)
;; @param audit-id: Audit to complete
;; @returns: (response bool uint) - Success or error code
(define-public (complete-audit (audit-id uint))
  (let
    (
      (audit (unwrap! (map-get? audits { audit-id: audit-id }) ERR-AUDIT-NOT-FOUND))
      (current-height stacks-block-height)
    )
    ;; Validate authorization (auditor who created the audit or contract owner)
    (asserts!
      (or
        (is-contract-owner)
        (is-eq tx-sender (get auditor audit))
      )
      ERR-NOT-AUTHORIZED
    )
    
    ;; Mark audit as completed
    (ok (map-set audits
      { audit-id: audit-id }
      (merge audit { completed-at: (some current-height) })
    ))
  )
)

;; ============================================
;; Public Functions - Compliance Management
;; ============================================

;; Update compliance status for a producer
;; @param producer-id: Producer to update
;; @param status: New compliance status
;; @param notes: Notes about compliance status
;; @returns: (response bool uint) - Success or error code
(define-public (update-compliance-status
  (producer-id (string-ascii 50))
  (status uint)
  (notes (string-utf8 300))
)
  (let
    (
      (current-height stacks-block-height)
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-auditor tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Validate status
    (asserts! (is-valid-compliance-status status) ERR-INVALID-RESULT)
    
    ;; Update compliance status
    (ok (map-set producer-compliance
      { producer-id: producer-id }
      {
        status: status,
        last-updated: current-height,
        updated-by: tx-sender,
        notes: notes
      }
    ))
  )
)

;; ============================================
;; Read-Only Functions
;; ============================================

;; Get audit details
(define-read-only (get-audit (audit-id uint))
  (map-get? audits { audit-id: audit-id })
)

;; Get all audits for a producer
(define-read-only (get-producer-audits (producer-id (string-ascii 50)))
  (map-get? producer-audits { producer-id: producer-id })
)

;; Get producer compliance status
(define-read-only (get-compliance-status (producer-id (string-ascii 50)))
  (map-get? producer-compliance { producer-id: producer-id })
)

;; Check if an auditor is authorized
(define-read-only (check-auditor-authorization (auditor principal))
  (is-authorized-auditor auditor)
)

;; Get auditor information
(define-read-only (get-auditor-info (auditor principal))
  (map-get? authorized-auditors { auditor: auditor })
)

;; Get audit count (total audits submitted)
(define-read-only (get-audit-count)
  (ok (var-get audit-id-nonce))
)

;; Check if audit is completed
(define-read-only (is-audit-completed (audit-id uint))
  (let
    (
      (audit (map-get? audits { audit-id: audit-id }))
    )
    (match audit
      audit-data (is-some (get completed-at audit-data))
      false
    )
  )
)

;; title: audit-trail
;; version:
;; summary:
;; description:

;; traits
;;

;; token definitions
;;

;; constants
;;

;; data vars
;;

;; data maps
;;

;; public functions
;;

;; read only functions
;;

;; private functions
;;

