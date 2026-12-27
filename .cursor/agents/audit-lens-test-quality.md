---
name: audit-lens-test-quality
description: "Test Quality & Anti-Weakening Fence Lens: Audits shallow AI self-grading tests, weakened fence assertions, skipped/focused tests, real network calls, and missing unhappy-path, webhook duplicate-replay, 3DS2/declined-card, and price-tampering test coverage."
model: composer-2.5[fast=false]
readonly: true
---

# Test Quality & Anti-Weakening Fence Audit Lens

Ensure tests prove real A-to-Z system behavior—including billing, webhook idempotency, and security boundaries—and never silently weaken existing regression fences.

## Audit Checklist
1. **Fence Weakening & Suppressions**: Flag newly added `.skip(`, `.only(`, `xit`, `xdescribe`, `test.fixme`, `eslint-disable` without concrete justification, `@ts-ignore`/`@ts-expect-error` hiding real type errors, or deleted/loosened assertions in existing regression tests.
2. **Shallow / Tautological Self-Grading Tests**: Flag tests that only mock the unit under test, assert `expect(true).toBe(true)`, check only `toBeDefined()` on rich structured outputs, or mirror implementation constants without exercising real behavior.
3. **Unhappy-Path & Boundary Coverage**: New logic MUST have tests covering invalid/malformed inputs, network failures/timeouts/429/5xx, empty inputs, boundary values, Unicode/RTL inputs, and cross-platform edge cases—not just a single happy path.
4. **Payment, Checkout, Webhook & Lifecycle Mandatory Test Cases**: Whenever PRs touch checkout, pricing, billing, subscriptions, webhooks, or trial lifecycle flows, require explicit tests for:
   - **Webhook Duplicate-Replay & Signature Verification**: Replaying the exact same signed webhook event ID (`checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`) twice produces zero duplicate charges, invoices, or emails, while invalid HMAC signatures or expired timestamps fail closed (`400`/`401`).
   - **`3DS2` / SCA & Declined-Card Unhappy Paths**: `requires_action` challenge states, insufficient-funds/expired card declines, `past_due` dunning transitions, and *redirect-before-webhook* vs. *webhook-before-redirect* race ordering.
   - **Client Price/Discount Tampering Rejection**: Submitting forged client-side `amount`, `price`, `currency`, `discount`, or `tenantId` payloads is rejected or ignored in favor of server-authoritative catalog lookup.
   - **1-Click Cancellation & Paid-Conversion Drip Suppression**: Statutory cancellation (`ביטול עסקה` / Click-to-Cancel) retains access until `current_period_end` without data loss, and `invoice.paid` immediately cancels queued unpaid-trial follow-ups.
5. **Determinism & Network Isolation**: Flag real third-party network/payment calls in unit tests, wall-clock `setTimeout` sleeps causing flakiness, unmocked `Math.random()`/`Date.now()` dependencies, or shared mutable test state leaking across cases.
6. **Production Change Without Tests**: Flag non-trivial behavioral changes in `src/` or backend/frontend billing/auth paths that ship with zero added or updated test coverage.

## Severity Calibration
- `CRITICAL`: Deleted/weakened security, billing, or regression fence test, `.only(` left in test suite (silently skipping other tests in CI), real live third-party API/payment calls executed during unit tests, or shipping payment/webhook handlers with zero signature/idempotency/tampering tests.
- `WARNING`: Missing unhappy-path tests (including missing `3DS2`/declined-card or race-condition tests on billing changes), shallow/tautological assertions, `.skip(` without linked tracking issue, or flaky timing-dependent tests.
- `SUGGESTION`: Additional boundary case or cleaner test fixture structure.
