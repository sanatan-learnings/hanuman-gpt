# Private limit-request form checks

The implementation is based on merged quota PR #99 (`abcd608`). The destination `sanatan-learnings/hanuman-gpt-support` was created and verified private. No live request issues or personal user details were added during development.

Checks:

- All 85 JavaScript tests pass, including private issue payloads, server-derived identifiers, no Support ID in the public status response, repository visibility changes, field validation, consent, bot verification, concurrent reservations, bounded retries, uncertain upstream failures, retention cleanup and no inference-quota/telemetry side effects.
- Wrangler deployment dry run passes with the existing Durable Object export and bindings.
- The real Miniflare/SQLite integration passes for quota/admin behavior and private request intake. The test creates one mocked support issue, verifies the attached server-derived key and zero Guidance-question consumption, then restarts the runtime and verifies confirmed retries do not create another issue.
- The Jekyll build passes. The browser regression against built HTML/styles passes for hidden Support IDs, the request form, mandatory consent, success confirmation, preserving fields after throttling, clearing them after success, no private local-storage data, and mobile Hindi rendering, alongside the existing quota/countdown checks.
- All GitHub, Turnstile verification and model calls in these tests are fixtures. No paid model API requests were made.

Activation requires the repository-scoped GitHub Issues credential and Turnstile settings described in [the setup guide](../../guides/guidance-limit-requests.md). This implementation is not yet deployed. Missing intake credentials disable only the request form, leaving Guidance and daily quotas available.

## Release integration

Integrated main at `f173d73`, preserving the new candidate retrieval, source verification and separate ranking/answer quota stages. All **130 JavaScript tests** pass. The Jekyll build, Wrangler dry run, SQLite integration (10 mocked model calls and one mocked support issue), and built-page desktop/mobile browser regression pass. The supplied repository-scoped token was verified by creating and immediately closing private support issue #1, containing no visitor details or credentials.

## Email removal

Email collection was subsequently removed from the English/Hindi form, submission payload and private issue body. The backend rejects the removed field. The updated 130-test suite, Jekyll build, Worker dry run, SQLite intake integration and built-page browser regression pass, including checks that there is no email input or submitted email property and that private issues omit the contact-email section.
