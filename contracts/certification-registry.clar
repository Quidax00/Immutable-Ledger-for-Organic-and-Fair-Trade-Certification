;; Certification Registry Smart Contract
;; Manages certification records, producer information, and certification lifecycle
;; Ensures transparent and immutable tracking of organic and fair-trade certifications

;; ============================================
;; Constants
;; ============================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-PRODUCER-NOT-FOUND (err u101))
(define-constant ERR-PRODUCER-ALREADY-EXISTS (err u102))
(define-constant ERR-CERTIFICATION-NOT-FOUND (err u103))
(define-constant ERR-CERTIFICATION-ALREADY-EXISTS (err u104))
(define-constant ERR-CERTIFICATION-EXPIRED (err u105))
(define-constant ERR-CERTIFICATION-REVOKED (err u106))
(define-constant ERR-INVALID-CERTIFICATION-TYPE (err u107))
(define-constant ERR-INVALID-EXPIRY-DATE (err u108))
(define-constant ERR-CERTIFICATION-ACTIVE (err u109))

;; Contract owner
(define-constant CONTRACT-OWNER tx-sender)

;; Certification types
(define-constant CERT-TYPE-ORGANIC u1)
(define-constant CERT-TYPE-FAIR-TRADE u2)
(define-constant CERT-TYPE-BOTH u3)

;; Certification status
(define-constant STATUS-ACTIVE u1)
(define-constant STATUS-EXPIRED u2)
(define-constant STATUS-REVOKED u3)

;; ============================================
;; Data Variables
;; ============================================

;; Counter for certification IDs
(define-data-var certification-id-nonce uint u0)

;; Counter for producer IDs
(define-data-var producer-id-nonce uint u0)

;; ============================================
;; Data Maps
;; ============================================

;; Producer information
;; Maps producer-id -> producer details
(define-map producers
  { producer-id: (string-ascii 50) }
  {
    name: (string-utf8 100),
    location: (string-utf8 200),
    contact: (string-utf8 100),
    registered-at: uint,
    registered-by: principal,
    active: bool
  }
)

;; Certification records
;; Maps certification-id -> certification details
(define-map certifications
  { cert-id: uint }
  {
    producer-id: (string-ascii 50),
    cert-type: uint,
    cert-number: (string-ascii 50),
    issued-date: uint,
    expiry-date: uint,
    issuer: principal,
    status: uint,
    revocation-reason: (optional (string-utf8 200)),
    revoked-at: (optional uint),
    revoked-by: (optional principal)
  }
)

;; Maps producer-id to list of certification IDs
(define-map producer-certifications
  { producer-id: (string-ascii 50) }
  { cert-ids: (list 100 uint) }
)

;; Maps certification number to certification ID for quick lookup
(define-map cert-number-index
  { cert-number: (string-ascii 50) }
  { cert-id: uint }
)

;; Authorized certifiers (addresses that can issue certifications)
(define-map authorized-certifiers
  { certifier: principal }
  { authorized: bool, authorized-at: uint }
)

;; ============================================
;; Private Functions
;; ============================================

;; Check if caller is contract owner
(define-private (is-contract-owner)
  (is-eq tx-sender CONTRACT-OWNER)
)

;; Check if caller is an authorized certifier
(define-private (is-authorized-certifier (certifier principal))
  (default-to false
    (get authorized (map-get? authorized-certifiers { certifier: certifier }))
  )
)

;; Validate certification type
(define-private (is-valid-cert-type (cert-type uint))
  (or
    (is-eq cert-type CERT-TYPE-ORGANIC)
    (or
      (is-eq cert-type CERT-TYPE-FAIR-TRADE)
      (is-eq cert-type CERT-TYPE-BOTH)
    )
  )
)

;; Validate date range (expiry must be greater than issued)
(define-private (is-valid-date-range (issued-date uint) (expiry-date uint))
  (> expiry-date issued-date)
)

;; ============================================
;; Public Functions - Authorization Management
;; ============================================

;; Add an authorized certifier (only contract owner)
(define-public (add-authorized-certifier (certifier principal))
  (let
    (
      (current-height stacks-block-height)
    )
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-certifiers
      { certifier: certifier }
      { authorized: true, authorized-at: current-height }
    ))
  )
)

;; Remove an authorized certifier (only contract owner)
(define-public (remove-authorized-certifier (certifier principal))
  (let
    (
      (current-height stacks-block-height)
    )
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-set authorized-certifiers
      { certifier: certifier }
      { authorized: false, authorized-at: current-height }
    ))
  )
)

;; ============================================
;; Public Functions - Producer Management
;; ============================================

;; Register a new producer
;; @param producer-id: Unique identifier for the producer
;; @param name: Producer name
;; @param location: Producer location
;; @param contact: Contact information
;; @returns: (response bool uint) - Success or error code
(define-public (register-producer
  (producer-id (string-ascii 50))
  (name (string-utf8 100))
  (location (string-utf8 200))
  (contact (string-utf8 100))
)
  (let
    (
      (existing-producer (map-get? producers { producer-id: producer-id }))
      (current-height stacks-block-height)
    )
    ;; Verify producer doesn't already exist
    (asserts! (is-none existing-producer) ERR-PRODUCER-ALREADY-EXISTS)
    
    ;; Only contract owner or authorized certifiers can register producers
    (asserts!
      (or (is-contract-owner) (is-authorized-certifier tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Store producer information
    (map-set producers
      { producer-id: producer-id }
      {
        name: name,
        location: location,
        contact: contact,
        registered-at: current-height,
        registered-by: tx-sender,
        active: true
      }
    )
    
    ;; Initialize empty certification list for producer
    (map-set producer-certifications
      { producer-id: producer-id }
      { cert-ids: (list) }
    )
    
    (var-set producer-id-nonce (+ (var-get producer-id-nonce) u1))
    (ok true)
  )
)

;; Update producer information
(define-public (update-producer
  (producer-id (string-ascii 50))
  (name (string-utf8 100))
  (location (string-utf8 200))
  (contact (string-utf8 100))
)
  (let
    (
      (producer (unwrap! (map-get? producers { producer-id: producer-id }) ERR-PRODUCER-NOT-FOUND))
    )
    ;; Only contract owner or authorized certifiers can update
    (asserts!
      (or (is-contract-owner) (is-authorized-certifier tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    (ok (map-set producers
      { producer-id: producer-id }
      (merge producer {
        name: name,
        location: location,
        contact: contact
      })
    ))
  )
)

;; Deactivate a producer
(define-public (deactivate-producer (producer-id (string-ascii 50)))
  (let
    (
      (producer (unwrap! (map-get? producers { producer-id: producer-id }) ERR-PRODUCER-NOT-FOUND))
    )
    ;; Only contract owner can deactivate
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    
    (ok (map-set producers
      { producer-id: producer-id }
      (merge producer { active: false })
    ))
  )
)

;; ============================================
;; Public Functions - Certification Management
;; ============================================

;; Issue a new certification
;; @param producer-id: Producer receiving the certification
;; @param cert-type: Type of certification (organic, fair-trade, or both)
;; @param cert-number: Unique certification number
;; @param issued-date: Date certification was issued (block height)
;; @param expiry-date: Date certification expires (block height)
;; @returns: (response uint uint) - Certification ID or error code
(define-public (issue-certification
  (producer-id (string-ascii 50))
  (cert-type uint)
  (cert-number (string-ascii 50))
  (issued-date uint)
  (expiry-date uint)
)
  (let
    (
      (new-cert-id (+ (var-get certification-id-nonce) u1))
      (producer (unwrap! (map-get? producers { producer-id: producer-id }) ERR-PRODUCER-NOT-FOUND))
      (existing-cert-lookup (map-get? cert-number-index { cert-number: cert-number }))
      (producer-cert-list (default-to
        { cert-ids: (list) }
        (map-get? producer-certifications { producer-id: producer-id })
      ))
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-certifier tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Validate certification type
    (asserts! (is-valid-cert-type cert-type) ERR-INVALID-CERTIFICATION-TYPE)
    
    ;; Validate date range
    (asserts! (is-valid-date-range issued-date expiry-date) ERR-INVALID-EXPIRY-DATE)
    
    ;; Check producer is active
    (asserts! (get active producer) ERR-PRODUCER-NOT-FOUND)
    
    ;; Ensure certification number is unique
    (asserts! (is-none existing-cert-lookup) ERR-CERTIFICATION-ALREADY-EXISTS)
    
    ;; Create certification record
    (map-set certifications
      { cert-id: new-cert-id }
      {
        producer-id: producer-id,
        cert-type: cert-type,
        cert-number: cert-number,
        issued-date: issued-date,
        expiry-date: expiry-date,
        issuer: tx-sender,
        status: STATUS-ACTIVE,
        revocation-reason: none,
        revoked-at: none,
        revoked-by: none
      }
    )
    
    ;; Index certification number
    (map-set cert-number-index
      { cert-number: cert-number }
      { cert-id: new-cert-id }
    )
    
    ;; Add to producer's certification list
    (map-set producer-certifications
      { producer-id: producer-id }
      { cert-ids: (unwrap-panic (as-max-len? (append (get cert-ids producer-cert-list) new-cert-id) u100)) }
    )
    
    ;; Increment nonce
    (var-set certification-id-nonce new-cert-id)
    
    (ok new-cert-id)
  )
)

;; Revoke an active certification
;; @param cert-id: Certification ID to revoke
;; @param reason: Reason for revocation
;; @returns: (response bool uint) - Success or error code
(define-public (revoke-certification
  (cert-id uint)
  (reason (string-utf8 200))
)
  (let
    (
      (certification (unwrap! (map-get? certifications { cert-id: cert-id }) ERR-CERTIFICATION-NOT-FOUND))
      (current-height stacks-block-height)
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-certifier tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Check certification is currently active
    (asserts! (is-eq (get status certification) STATUS-ACTIVE) ERR-CERTIFICATION-REVOKED)
    
    ;; Update certification status
    (ok (map-set certifications
      { cert-id: cert-id }
      (merge certification {
        status: STATUS-REVOKED,
        revocation-reason: (some reason),
        revoked-at: (some current-height),
        revoked-by: (some tx-sender)
      })
    ))
  )
)

;; Renew an expiring certification
;; @param cert-id: Certification ID to renew
;; @param new-expiry-date: New expiry date
;; @returns: (response bool uint) - Success or error code
(define-public (renew-certification
  (cert-id uint)
  (new-expiry-date uint)
)
  (let
    (
      (certification (unwrap! (map-get? certifications { cert-id: cert-id }) ERR-CERTIFICATION-NOT-FOUND))
    )
    ;; Validate authorization
    (asserts!
      (or (is-contract-owner) (is-authorized-certifier tx-sender))
      ERR-NOT-AUTHORIZED
    )
    
    ;; Check certification is active
    (asserts! (is-eq (get status certification) STATUS-ACTIVE) ERR-CERTIFICATION-REVOKED)
    
    ;; Validate new expiry date
    (asserts! (> new-expiry-date (get expiry-date certification)) ERR-INVALID-EXPIRY-DATE)
    
    ;; Update expiry date
    (ok (map-set certifications
      { cert-id: cert-id }
      (merge certification { expiry-date: new-expiry-date })
    ))
  )
)

;; ============================================
;; Read-Only Functions
;; ============================================

;; Get producer information
(define-read-only (get-producer (producer-id (string-ascii 50)))
  (map-get? producers { producer-id: producer-id })
)

;; Get certification details
(define-read-only (get-certification (cert-id uint))
  (map-get? certifications { cert-id: cert-id })
)

;; Get certification by certification number
(define-read-only (get-certification-by-number (cert-number (string-ascii 50)))
  (let
    (
      (cert-lookup (map-get? cert-number-index { cert-number: cert-number }))
    )
    (match cert-lookup
      lookup (map-get? certifications { cert-id: (get cert-id lookup) })
      none
    )
  )
)

;; Get all certifications for a producer
(define-read-only (get-producer-certifications (producer-id (string-ascii 50)))
  (map-get? producer-certifications { producer-id: producer-id })
)

;; Check if certification is currently valid
(define-read-only (is-certification-valid (cert-id uint))
  (let
    (
      (certification (map-get? certifications { cert-id: cert-id }))
      (current-height stacks-block-height)
    )
    (match certification
      cert
        (and
          (is-eq (get status cert) STATUS-ACTIVE)
          (>= (get expiry-date cert) current-height)
        )
      false
    )
  )
)

;; Check if a certifier is authorized
(define-read-only (check-certifier-authorization (certifier principal))
  (is-authorized-certifier certifier)
)

;; Get certification ID nonce (total certifications issued)
(define-read-only (get-certification-count)
  (ok (var-get certification-id-nonce))
)

;; Get producer ID nonce (total producers registered)
(define-read-only (get-producer-count)
  (ok (var-get producer-id-nonce))
)

;; title: certification-registry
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

