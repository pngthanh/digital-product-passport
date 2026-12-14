# Digital Product Passport

[![CI](https://github.com/pngthanh/digital-product-passport/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pngthanh/digital-product-passport/actions/workflows/ci.yml)

Scan a QR label to see who issued a product, how it reached the buyer, and what happened after the sale. The application checks the public record in PostgreSQL against smart contracts on Monad Testnet. Visitors can also verify the record directly from their browser.

**Academic project · Team of three · Testnet**

[Demo walkthrough](docs/demo-kich-ban.md) · [Setup and operations](TECHNICAL_GUIDE.md) · [Test scenarios](docs/kich-ban-kiem-thu.md) · [Verification design](docs/m11-verification.md)

## What happens if a record changes?

Consider a laptop that has already been sold. If its database record is changed to show a different status, the public lookup should flag the discrepancy without mistaking an indexing delay for tampering.

1. The visitor scans the QR code or enters the 12-character code at `/lookup`.
2. The API compares six parts of the passport with contract state at the corresponding indexed blocks.
3. The page identifies differences and shows the on-chain values. A confirmed mismatch opens an alert for administrators. Repeated checks reuse the open alert.
4. A visitor can request a separate browser check. The browser reads the contracts through RPC and recomputes the metadata hash from the displayed fields.

[Read the VER-01 integration test](apps/api/test/verification/verification.e2e-spec.ts) · [Inspect the comparison logic](apps/api/src/modules/verification/domain/verification.ts)

**Verification boundary.** A copied label can point to a valid record. A successful check establishes agreement with the digital record. It cannot prove that the physical item carrying the label is genuine.

## Product lifecycle

| Stage                                     | Workflow                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Issuance](docs/m5-products.md)           | A manufacturer registers individual products or batches and generates QR labels.                                 |
| [Distribution](docs/m6-distribution.md)   | A retailer confirms custody, records a sale and activates the buyer's warranty.                                  |
| [After-sales service](docs/m7-service.md) | A service center opens and closes repair tickets. [Inspectors](docs/m8-inspection.md) record inspection results. |
| [Ownership transfer](docs/m9-transfer.md) | The owner initiates a transfer. Ownership changes when the recipient accepts.                                    |
| [Lifecycle events](docs/m10-lifecycle.md) | Manufacturers issue recalls. Owners report loss or retirement.                                                   |

## Architecture

```mermaid
flowchart LR
    Visitor[Customer or operator] --> Web[Next.js]
    Web --> API[NestJS API]
    API --> DB[(PostgreSQL)]
    API -->|Signed permits| Web
    Web -->|User approval| Wallet[MetaMask]
    Wallet -->|Transactions| Chain[Monad Testnet]
    Chain -->|Event logs| Worker[Indexer worker]
    Worker -->|Prisma projections| DB
    API -->|Verification reads| Chain
    Web -->|Independent reads| Chain
```

- **Identity and signing.** The API authenticates sessions. For actions requiring authorization, the registrar signs an EIP-712 permit. Users sign transactions in their own wallets. [Identity design](docs/m2-identity-auth.md)
- **Event processing.** The worker scans pending and finalized blocks. Event finalization, projection updates and checkpoint advancement share a database transaction. [Indexer design](docs/m3-indexer.md)
- **Verification.** The API checks the product profile, issuer, state, custody, owner and warranty. Each check distinguishes a match, a mismatch, pending synchronization and an unavailable chain read. [Shared types](packages/shared/src/api/verification.ts)
- **Monitoring.** Administrators can inspect anomalies and audit records. [Monitoring design](docs/m12-audit-dashboard.md)

## Run your own instance

[Set up your own database, contracts, admin account and wallet](docs/installation.md) on Monad Testnet. Start with an empty database and keep the deployment wallet under your control.

## Run a temporary demo

After cloning, start Docker Desktop and run from the repository root.

```powershell
pnpm install --frozen-lockfile
pnpm demo
```

Open the printed passport URL or [sign in](http://localhost:3000/login) as `admin@demo.dpp.vn` with the temporary password shown in your interactive terminal. See [all seven demo accounts](docs/local-demo.md#đăng-nhập-bản-demo) or [set up your own admin and MetaMask](docs/local-demo.md#chọn-cách-thử-admin-trên-hardhat).

Press Ctrl+C to discard this session. The script launches a temporary database and local chain, generates throwaway credentials and checks the sample serial. Keep ports 3000, 4000 and 8545 free. No .env file is required.

**Manual setup → [From a fresh clone to a working local demo (PowerShell, Vietnamese)](docs/local-demo.md)**

Use Node.js 22.13 or later, pnpm 10.28.0 and Docker. The local walkthrough uses a dedicated PostgreSQL database and a Hardhat node. It explains how to generate the two application secrets and collect seven contract addresses and six indexing checkpoints. The automated sample and public lookup require no personal wallet or testnet funds.

For Monad Testnet, see the [deployment guide](TECHNICAL_GUIDE.md#7-chuẩn-bị-ví-deploy). Use a separate database and configuration for each chain.

- [Walk through the sample product](docs/demo-kich-ban.md)
- [Download sample inputs](docs/du-lieu-mau/)
- [Review the Solidity contracts](packages/contracts/contracts/)

## Tests

With the test database configured and running, use the same checks as the [CI workflow](.github/workflows/ci.yml).

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @dpp/api db:deploy:test
pnpm test:e2e
pnpm build
```

Start with [duplicate event handling](apps/api/test/chain-sync/indexer.e2e-spec.ts), [chain reorganizations](apps/api/test/hardening/reorg.e2e-spec.ts) and [ownership transfers](apps/api/test/transfer/transfer.e2e-spec.ts). For performance measurements and their limitations, see the [benchmark notes](docs/m13-benchmark-hardening.md).
