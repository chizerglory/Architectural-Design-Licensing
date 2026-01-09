;; Architectural Design Licensing Smart Contract
;; Manages licensing, royalties, and usage rights for architectural designs

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u200))
(define-constant err-not-found (err u201))
(define-constant err-unauthorized (err u202))
(define-constant err-already-exists (err u203))
(define-constant err-invalid-price (err u204))
(define-constant err-insufficient-payment (err u205))
(define-constant err-license-expired (err u206))
(define-constant err-transfer-failed (err u207))
(define-constant err-invalid-percentage (err u208))
(define-constant err-design-not-active (err u209))
(define-constant err-usage-limit-exceeded (err u210))
(define-constant err-invalid-license-type (err u211))

;; Data Variables
(define-data-var design-id-nonce uint u0)
(define-data-var license-id-nonce uint u0)
(define-data-var usage-id-nonce uint u0)
(define-data-var timestamp-counter uint u0)  ;; Simulates time progression

;; Data Maps

;; Architect Registry
(define-map architects
    principal
    {
        name: (string-ascii 100),
        firm: (string-ascii 100),
        verified: bool,
        certification-number: (string-ascii 50),
        total-designs: uint,
        total-revenue: uint,
        active: bool,
        registration-time: uint
    }
)

;; Architectural Designs
(define-map designs
    uint
    {
        architect: principal,
        design-name: (string-ascii 200),
        description: (string-ascii 1000),
        category: (string-ascii 50),  ;; "residential", "commercial", "industrial", etc.
        design-type: (string-ascii 50),  ;; "blueprint", "3d-model", "concept", "full-package"
        base-price: uint,
        royalty-percentage: uint,  ;; percentage * 100 (e.g., 500 = 5%)
        file-hash: (string-ascii 64),  ;; IPFS or SHA-256 hash
        thumbnail-uri: (string-ascii 256),
        created-at: uint,
        total-licenses: uint,
        total-revenue: uint,
        active: bool,
        exclusive: bool
    }
)

;; License Types and Terms
(define-map licenses
    uint
    {
        design-id: uint,
        licensee: principal,
        architect: principal,
        license-type: (string-ascii 50),  ;; "single-use", "multiple-use", "commercial", "educational"
        price-paid: uint,
        usage-limit: uint,  ;; 0 = unlimited
        current-usage: uint,
        issued-at: uint,
        duration-units: uint,  ;; Duration in time units
        expires-at: uint,
        territory: (string-ascii 100),  ;; Geographic restriction
        modifications-allowed: bool,
        sublicense-allowed: bool,
        active: bool,
        terms: (string-ascii 500)
    }
)

;; Usage Tracking
(define-map usage-records
    uint
    {
        license-id: uint,
        design-id: uint,
        licensee: principal,
        project-name: (string-ascii 200),
        project-location: (string-ascii 200),
        usage-date: uint,
        usage-type: (string-ascii 50),  ;; "construction", "modification", "reference"
        notes: (string-ascii 500)
    }
)

;; Revenue Sharing Agreements
(define-map revenue-shares
    { design-id: uint, collaborator: principal }
    {
        share-percentage: uint,
        total-earned: uint,
        active: bool
    }
)

;; Design Reviews and Ratings
(define-map design-reviews
    { design-id: uint, reviewer: principal }
    {
        rating: uint,  ;; 1-5 stars
        comment: (string-ascii 500),
        review-date: uint
    }
)

;; Architect's designs tracking
(define-map architect-designs
    principal
    (list 200 uint)
)

;; Licensee's licenses tracking
(define-map licensee-licenses
    principal
    (list 100 uint)
)

;; Design collaborators tracking
(define-map design-collaborators
    uint
    (list 20 principal)
)

;; Read-only functions

(define-read-only (get-architect (architect principal))
    (map-get? architects architect)
)

(define-read-only (get-design (design-id uint))
    (map-get? designs design-id)
)

(define-read-only (get-license (license-id uint))
    (map-get? licenses license-id)
)

(define-read-only (get-usage-record (usage-id uint))
    (map-get? usage-records usage-id)
)

(define-read-only (get-revenue-share (design-id uint) (collaborator principal))
    (map-get? revenue-shares { design-id: design-id, collaborator: collaborator })
)

(define-read-only (get-design-review (design-id uint) (reviewer principal))
    (map-get? design-reviews { design-id: design-id, reviewer: reviewer })
)

(define-read-only (get-architect-designs (architect principal))
    (default-to (list) (map-get? architect-designs architect))
)

(define-read-only (get-licensee-licenses (licensee principal))
    (default-to (list) (map-get? licensee-licenses licensee))
)

(define-read-only (get-design-collaborators (design-id uint))
    (default-to (list) (map-get? design-collaborators design-id))
)

(define-read-only (get-current-timestamp)
    (var-get timestamp-counter)
)

(define-read-only (is-license-valid (license-id uint))
    (match (map-get? licenses license-id)
        license-data 
        (let
            (
                (current-time (var-get timestamp-counter))
                (not-expired (<= current-time (get expires-at license-data)))
                (usage-ok (or 
                    (is-eq (get usage-limit license-data) u0)
                    (< (get current-usage license-data) (get usage-limit license-data))
                ))
            )
            (and (get active license-data) not-expired usage-ok)
        )
        false
    )
)

(define-read-only (calculate-license-price (design-id uint) (license-type (string-ascii 50)))
    (match (map-get? designs design-id)
        design-data
        (let
            (
                (base (get base-price design-data))
                (multiplier 
                    (if (is-eq license-type "single-use") u100
                    (if (is-eq license-type "multiple-use") u250
                    (if (is-eq license-type "commercial") u500
                    (if (is-eq license-type "educational") u50
                    u100))))
                )
            )
            (ok (/ (* base multiplier) u100))
        )
        err-not-found
    )
)

;; Public functions

;; Register as an architect
(define-public (register-architect 
    (name (string-ascii 100))
    (firm (string-ascii 100))
    (certification-number (string-ascii 50))
)
    (let
        (
            (current-time (var-get timestamp-counter))
        )
        (asserts! (is-none (map-get? architects tx-sender)) err-already-exists)
        (ok (map-set architects tx-sender {
            name: name,
            firm: firm,
            verified: false,
            certification-number: certification-number,
            total-designs: u0,
            total-revenue: u0,
            active: true,
            registration-time: current-time
        }))
    )
)

;; Verify architect (owner only)
(define-public (verify-architect (architect principal))
    (begin
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        (match (map-get? architects architect)
            architect-data (ok (map-set architects architect 
                (merge architect-data { verified: true })
            ))
            err-not-found
        )
    )
)

;; Submit architectural design
(define-public (submit-design
    (design-name (string-ascii 200))
    (description (string-ascii 1000))
    (category (string-ascii 50))
    (design-type (string-ascii 50))
    (base-price uint)
    (royalty-percentage uint)
    (file-hash (string-ascii 64))
    (thumbnail-uri (string-ascii 256))
    (exclusive bool)
)
    (let
        (
            (design-id (+ (var-get design-id-nonce) u1))
            (current-time (var-get timestamp-counter))
        )
        (match (map-get? architects tx-sender)
            architect-data
            (begin
                (asserts! (get verified architect-data) err-unauthorized)
                (asserts! (> base-price u0) err-invalid-price)
                (asserts! (<= royalty-percentage u3000) err-invalid-percentage)  ;; max 30%
                
                ;; Create design
                (map-set designs design-id {
                    architect: tx-sender,
                    design-name: design-name,
                    description: description,
                    category: category,
                    design-type: design-type,
                    base-price: base-price,
                    royalty-percentage: royalty-percentage,
                    file-hash: file-hash,
                    thumbnail-uri: thumbnail-uri,
                    created-at: current-time,
                    total-licenses: u0,
                    total-revenue: u0,
                    active: true,
                    exclusive: exclusive
                })
                
                ;; Update architect's design list
                (map-set architect-designs tx-sender
                    (unwrap-panic (as-max-len? 
                        (append (get-architect-designs tx-sender) design-id) 
                        u200
                    ))
                )
                
                ;; Update architect stats
                (map-set architects tx-sender
                    (merge architect-data {
                        total-designs: (+ (get total-designs architect-data) u1)
                    })
                )
                
                (var-set design-id-nonce design-id)
                (ok design-id)
            )
            err-not-found
        )
    )
)

;; Add collaborator with revenue share
(define-public (add-collaborator (design-id uint) (collaborator principal) (share-percentage uint))
    (match (map-get? designs design-id)
        design-data
        (begin
            (asserts! (is-eq tx-sender (get architect design-data)) err-unauthorized)
            (asserts! (<= share-percentage u5000) err-invalid-percentage)  ;; max 50%
            
            ;; Set revenue share
            (map-set revenue-shares 
                { design-id: design-id, collaborator: collaborator }
                {
                    share-percentage: share-percentage,
                    total-earned: u0,
                    active: true
                }
            )
            
            ;; Add to collaborators list
            (map-set design-collaborators design-id
                (unwrap-panic (as-max-len? 
                    (append (get-design-collaborators design-id) collaborator) 
                    u20
                ))
            )
            
            (ok true)
        )
        err-not-found
    )
)

;; Purchase license
(define-public (purchase-license
    (design-id uint)
    (license-type (string-ascii 50))
    (duration-units uint)
    (usage-limit uint)
    (territory (string-ascii 100))
    (modifications-allowed bool)
)
    (match (map-get? designs design-id)
        design-data
        (let
            (
                (license-id (+ (var-get license-id-nonce) u1))
                (current-time (var-get timestamp-counter))
                (expires-at (+ current-time duration-units))
                (price (unwrap! (calculate-license-price design-id license-type) err-invalid-price))
                (architect (get architect design-data))
            )
            (asserts! (get active design-data) err-design-not-active)
            
            ;; Transfer payment to architect
            (try! (stx-transfer? price tx-sender architect))
            
            ;; Create license
            (map-set licenses license-id {
                design-id: design-id,
                licensee: tx-sender,
                architect: architect,
                license-type: license-type,
                price-paid: price,
                usage-limit: usage-limit,
                current-usage: u0,
                issued-at: current-time,
                duration-units: duration-units,
                expires-at: expires-at,
                territory: territory,
                modifications-allowed: modifications-allowed,
                sublicense-allowed: false,
                active: true,
                terms: "Standard architectural design license"
            })
            
            ;; Update licensee's licenses
            (map-set licensee-licenses tx-sender
                (unwrap-panic (as-max-len? 
                    (append (get-licensee-licenses tx-sender) license-id) 
                    u100
                ))
            )
            
            ;; Update design stats
            (map-set designs design-id
                (merge design-data {
                    total-licenses: (+ (get total-licenses design-data) u1),
                    total-revenue: (+ (get total-revenue design-data) price)
                })
            )
            
            ;; Update architect revenue
            (match (map-get? architects architect)
                arch-data
                (map-set architects architect
                    (merge arch-data {
                        total-revenue: (+ (get total-revenue arch-data) price)
                    })
                )
                true
            )
            
            (var-set license-id-nonce license-id)
            (ok license-id)
        )
        err-not-found
    )
)

;; Record design usage
(define-public (record-usage
    (license-id uint)
    (project-name (string-ascii 200))
    (project-location (string-ascii 200))
    (usage-type (string-ascii 50))
    (notes (string-ascii 500))
)
    (match (map-get? licenses license-id)
        license-data
        (let
            (
                (usage-id (+ (var-get usage-id-nonce) u1))
                (current-time (var-get timestamp-counter))
            )
            (asserts! (is-eq tx-sender (get licensee license-data)) err-unauthorized)
            (asserts! (is-license-valid license-id) err-license-expired)
            
            ;; Check usage limit
            (asserts! 
                (or 
                    (is-eq (get usage-limit license-data) u0)
                    (< (get current-usage license-data) (get usage-limit license-data))
                )
                err-usage-limit-exceeded
            )
            
            ;; Record usage
            (map-set usage-records usage-id {
                license-id: license-id,
                design-id: (get design-id license-data),
                licensee: tx-sender,
                project-name: project-name,
                project-location: project-location,
                usage-date: current-time,
                usage-type: usage-type,
                notes: notes
            })
            
            ;; Update license usage count
            (map-set licenses license-id
                (merge license-data {
                    current-usage: (+ (get current-usage license-data) u1)
                })
            )
            
            (var-set usage-id-nonce usage-id)
            (ok usage-id)
        )
        err-not-found
    )
)

;; Submit design review
(define-public (submit-review
    (design-id uint)
    (rating uint)
    (comment (string-ascii 500))
)
    (let
        (
            (current-time (var-get timestamp-counter))
        )
        (asserts! (and (>= rating u1) (<= rating u5)) err-invalid-percentage)
        (match (map-get? designs design-id)
            design-data
            (begin
                (ok (map-set design-reviews
                    { design-id: design-id, reviewer: tx-sender }
                    {
                        rating: rating,
                        comment: comment,
                        review-date: current-time
                    }
                ))
            )
            err-not-found
        )
    )
)

;; Renew license
(define-public (renew-license (license-id uint) (additional-duration uint))
    (match (map-get? licenses license-id)
        license-data
        (let
            (
                (price (unwrap! 
                    (calculate-license-price (get design-id license-data) (get license-type license-data)) 
                    err-invalid-price
                ))
                (renewal-price (/ (* price additional-duration) (get duration-units license-data)))
            )
            (asserts! (is-eq tx-sender (get licensee license-data)) err-unauthorized)
            
            ;; Transfer renewal payment
            (try! (stx-transfer? renewal-price tx-sender (get architect license-data)))
            
            ;; Update expiration
            (ok (map-set licenses license-id
                (merge license-data {
                    expires-at: (+ (get expires-at license-data) additional-duration)
                })
            ))
        )
        err-not-found
    )
)

;; Deactivate design
(define-public (deactivate-design (design-id uint))
    (match (map-get? designs design-id)
        design-data
        (begin
            (asserts! (is-eq tx-sender (get architect design-data)) err-unauthorized)
            (ok (map-set designs design-id
                (merge design-data { active: false })
            ))
        )
        err-not-found
    )
)

;; Revoke license (architect only, with valid reason)
(define-public (revoke-license (license-id uint) (reason (string-ascii 200)))
    (match (map-get? licenses license-id)
        license-data
        (begin
            (asserts! (is-eq tx-sender (get architect license-data)) err-unauthorized)
            (ok (map-set licenses license-id
                (merge license-data { active: false })
            ))
        )
        err-not-found
    )
)

;; Increment timestamp (simulates time progression)
(define-public (increment-timestamp (units uint))
    (begin
        (asserts! (is-eq tx-sender contract-owner) err-owner-only)
        (ok (var-set timestamp-counter (+ (var-get timestamp-counter) units)))
    )
)