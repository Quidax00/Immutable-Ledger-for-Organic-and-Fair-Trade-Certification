# Immutable Ledger for Organic and Fair-Trade Certification

A blockchain-based system for transparent, tamper-proof tracking and verification of organic and fair-trade certifications throughout the supply chain. Built on the Stacks blockchain using Clarity smart contracts for maximum security and immutability.

## Table of Contents

- [Overview](#overview)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Smart Contracts](#smart-contracts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)
- [Support](#support)

## Overview

The Immutable Ledger for Organic and Fair-Trade Certification solves critical trust and transparency issues in certification systems by leveraging blockchain technology. This platform enables:

- **Transparent Certification Tracking**: All certification records are immutable and publicly verifiable
- **Fraud Prevention**: Cryptographic verification eliminates counterfeit certifications
- **Efficient Auditing**: Automated audit workflows reduce time and costs
- **Supply Chain Traceability**: Complete visibility from producer to consumer
- **Regulatory Compliance**: Meets international standards (Fairtrade, USDA Organic, etc.)

For detailed requirements and architecture, see [docs/PRD.md](docs/PRD.md).

## Technology Stack

- **Blockchain**: Stacks (Bitcoin Layer 2)
- **Smart Contracts**: Clarity
- **Testing Framework**: Vitest with Clarinet SDK
- **Build Tool**: Clarinet
- **Language**: TypeScript
- **Node.js**: v18 or higher

## Project Structure

```
Immutable-Ledger-for-Organic-and-Fair-Trade-Certification/
├── contracts/                    # Clarity smart contracts
│   ├── certification-registry.clar
│   ├── audit-trail.clar
│   ├── supply-chain-tracker.clar
│   └── compliance-validator.clar
├── tests/                        # Smart contract tests
│   ├── certification-registry.test.ts
│   ├── audit-trail.test.ts
│   ├── supply-chain-tracker.test.ts
│   └── compliance-validator.test.ts
├── settings/                     # Network configurations
│   ├── Devnet.toml              # Local development network
│   ├── Testnet.toml             # Stacks testnet configuration
│   └── Mainnet.toml             # Stacks mainnet configuration
├── docs/                         # Documentation
│   └── PRD.md                   # Product Requirements Document
├── Clarinet.toml                # Clarinet project configuration
├── package.json                 # Node.js dependencies
├── tsconfig.json                # TypeScript configuration
├── vitest.config.js             # Vitest configuration
└── README.md                    # This file
```

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher (or yarn/pnpm)
- **Clarinet**: v2.0.0 or higher
- **Git**: For version control

### Installation Instructions

#### Node.js and npm

Download and install from [nodejs.org](https://nodejs.org/). Verify installation:

```bash
node --version
npm --version
```

#### Clarinet

Install Clarinet globally using npm:

```bash
npm install -g @hirosystems/clarinet
```

Verify installation:

```bash
clarinet --version
```

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/Immutable-Ledger-for-Organic-and-Fair-Trade-Certification.git
cd Immutable-Ledger-for-Organic-and-Fair-Trade-Certification
```

### 2. Install Dependencies

```bash
npm install
```

This installs:
- `@hirosystems/clarinet-sdk`: Clarinet SDK for testing
- `@stacks/transactions`: Stacks transaction library
- `vitest`: Testing framework
- `vitest-environment-clarinet`: Clarinet test environment
- `chokidar-cli`: File watcher for development

### 3. Verify Installation

```bash
npm run test
```

This runs the test suite to verify everything is set up correctly.

## Configuration

### Network Settings

The project supports three network environments configured in the `settings/` directory:

#### Devnet (Local Development)

`settings/Devnet.toml` contains:
- 8 pre-funded test wallets with 100 million STX each
- Bitcoin testnet integration
- Local Stacks node, API, and explorer
- POX stacking configuration

To use devnet:

```bash
clarinet integrate
```

#### Testnet

`settings/Testnet.toml` connects to Stacks testnet. Configure your mnemonic:

```toml
[accounts.deployer]
mnemonic = "<YOUR PRIVATE TESTNET MNEMONIC HERE>"
```

#### Mainnet

`settings/Mainnet.toml` connects to Stacks mainnet. Configure your mnemonic:

```toml
[accounts.deployer]
mnemonic = "<YOUR PRIVATE MAINNET MNEMONIC HERE>"
```

### Environment Variables

Create a `.env` file in the project root (not committed to version control):

```bash
# Network configuration
STACKS_NETWORK=devnet
STACKS_RPC_URL=http://localhost:20443

# Contract deployment
DEPLOYER_MNEMONIC=<your-mnemonic>
DEPLOYMENT_FEE_RATE=10

# Testing
TEST_TIMEOUT=30000
```

## Usage

### Running the Development Environment

#### Start Local Devnet

```bash
clarinet integrate
```

This starts:
- Bitcoin node on port 18444
- Stacks node on port 20443
- Stacks API on port 3999
- Stacks Explorer on http://localhost:8000

#### Run Tests

Execute all tests:

```bash
npm run test
```

Run tests in watch mode (re-runs on file changes):

```bash
npm run test:watch
```

Generate coverage and cost reports:

```bash
npm run test:report
```

### Deploying Smart Contracts

#### Deploy to Devnet

```bash
clarinet contract deploy --network devnet
```

#### Deploy to Testnet

```bash
clarinet contract deploy --network testnet
```

#### Deploy to Mainnet

```bash
clarinet contract deploy --network mainnet
```

### Interacting with Contracts

Use the Clarinet REPL to interact with deployed contracts:

```bash
clarinet repl
```

Example commands in REPL:

```clarity
(contract-call? .certification-registry register-producer "producer-1" "Farm Name")
(contract-call? .certification-registry get-producer "producer-1")
```

## Smart Contracts

### Core Contracts

#### CertificationRegistry (certification-registry.clar)

Manages certification records and producer information.

**Key Functions:**
- `register-producer`: Register a new producer
- `issue-certification`: Issue a certification to a producer
- `get-certification`: Retrieve certification details
- `revoke-certification`: Revoke an active certification

#### AuditTrail (audit-trail.clar)

Records all audit activities immutably.

**Key Functions:**
- `submit-audit`: Submit audit findings
- `get-audit-history`: Retrieve audit records
- `update-compliance-status`: Update compliance status

#### SupplyChainTracker (supply-chain-tracker.clar)

Tracks product batches through the supply chain.

**Key Functions:**
- `create-batch`: Create a new product batch
- `transfer-batch`: Transfer batch ownership
- `get-batch-history`: Retrieve batch transaction history

#### ComplianceValidator (compliance-validator.clar)

Validates certification compliance and manages disputes.

**Key Functions:**
- `validate-compliance`: Check compliance status
- `submit-dispute`: Submit a compliance dispute
- `resolve-dispute`: Resolve a dispute

## Testing

### Test Structure

Tests are located in the `tests/` directory and follow the naming convention `*.test.ts`.

### Running Tests

```bash
npm run test
```

### Test Coverage

Generate coverage reports:

```bash
npm run test:report
```

Reports include:
- Code coverage percentage
- Gas cost analysis
- Execution costs

### Writing Tests

Example test file structure:

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { Simnet } from "@hirosystems/clarinet-sdk";

describe("CertificationRegistry", () => {
  let simnet: Simnet;

  beforeEach(async () => {
    simnet = await Simnet.getInstance();
  });

  it("should register a producer", async () => {
    const result = simnet.callPublicFn(
      "certification-registry",
      "register-producer",
      ["producer-1", "Farm Name"]
    );
    expect(result).toBeOk();
  });
});
```

## Deployment

### Pre-Deployment Checklist

- [ ] All tests pass: `npm run test`
- [ ] Code coverage acceptable: `npm run test:report`
- [ ] Contracts reviewed and audited
- [ ] Network configuration verified
- [ ] Deployer account funded with STX

### Deployment Steps

#### 1. Testnet Deployment

```bash
# Update testnet mnemonic in settings/Testnet.toml
clarinet contract deploy --network testnet
```

#### 2. Mainnet Deployment

```bash
# Update mainnet mnemonic in settings/Mainnet.toml
clarinet contract deploy --network mainnet
```

### Post-Deployment

After deployment, verify contracts:

```bash
clarinet contract info --network <network-name>
```

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature/your-feature`
5. Submit a pull request

### Code Standards

- Follow Clarity best practices from [Clarity of Mind](https://book.clarity-lang.org/)
- Write tests for all new functionality
- Maintain TypeScript strict mode compliance
- Use kebab-case for contract names and functions
- Document complex logic with comments

## License

This project is licensed under the ISC License. See LICENSE file for details.

## Support

For questions, issues, or support:

- **Documentation**: See [docs/PRD.md](docs/PRD.md) for detailed requirements
- **Issues**: Open an issue on GitHub
- **Discussions**: Use GitHub Discussions for questions
- **Email**: Contact the maintainers

### Useful Resources

- [Stacks Documentation](https://docs.stacks.co/)
- [Clarity Language Guide](https://book.clarity-lang.org/)
- [Clarinet Documentation](https://docs.hiro.so/clarinet)
- [Stacks Blockchain API](https://docs.hiro.so/api)

