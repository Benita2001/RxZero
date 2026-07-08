# RxZeroo

**Your health information should be private and your treatment history should be enforceable without ever being exposed.**

RxZero is a confidential prescription system built on the Zama Protocol using Fully Homomorphic Encryption (FHE). It lets a pharmacist verify and fulfill a prescription and lets the protocol correctly enforce refill limits, including for controlled substances without the drug, dosage or remaining refill count ever being visible on a public ledger to anyone who isn't explicitly authorized to see them.

**Live demo:** [rxzero.vercel.app] *(update once deployed)*
**Contract:** `0xDEd62579803Bd9F09121538c7C5483Daec47F793` (Sepolia Testnet)
**Network:** Ethereum Sepolia
**Demo Video:**

---

## What Problem Does RxZero Solve?

A prescription is one of the most involuntarily confessional documents most people ever produce. 
**The privacy violation is structural:**

- Insurance companies see prescriptions for antidepressants, HIV medication, or reproductive health drugs and can discriminate on that basis
- Prescription databases get breached, exposing a patient's full condition history at once
- Employers or acquaintances glimpse a prescription and draw conclusions about a person's private medical life

**The stigma-avoidance problem:**

People managing mental health conditions, addiction, HIV or reproductive health needs sometimes avoid filling prescriptions they need because the fear of exposure outweighs the fear of the untreated condition. Under-treatment in turn makes outcomes worse.

**The enforcement problem, specifically for controlled substances:**

Opioids and other controlled substances need real refill enforcement — a patient shouldn't be able to fill the same prescription twice, at two pharmacies, without either pharmacy knowing. Historically, solving this required a *shared, visible* prescription registry: fraud prevention purchased at the cost of confidentiality, since traditional systems can't enforce a limit on data they can't see.

**Why this needs FHE, specifically not just "a private database" and not just "a smart contract":**

Enforcement alone doesn't require encryption — a plain onchain counter can already prevent double-filling. Confidentiality alone doesn't require a blockchain — a private, access-controlled database can already hide data. What's hard is doing *both at once*: enforcing a refill limit correctly, onchain, verifiably, while the drug identity, dosage, and remaining refill count all stay encrypted the entire time, only ever decryptable by parties explicitly authorized to see them. That is the specific, non-decorative case for Fully Homomorphic Encryption — computing directly on ciphertext, never touching plaintext onchain, so the enforcement and the confidentiality can coexist in the same system instead of trading off against each other.

---

## Use Cases

**Sarah — The Mental Health Patient**
Sarah's doctor issues an encrypted prescription onchain. The drug code, dosage, and refill count are all ciphertext from the moment they're written. Sarah can decrypt and view her own full record any time. No one scanning the chain — not a validator, not a stranger, not an insurer — can read her diagnosis-adjacent data, because it was never written in plaintext in the first place.

**Maria — Controlled Substance, Post-Surgery**
Maria has a legitimate opioid prescription with 3 authorized refills. Each time a pharmacist fulfills it, the contract computes a comparison directly on the encrypted refill counter (`FHE.gt(refillsRemaining, 0)`) and conditionally decrements it (`FHE.select`) — all without the counter ever being decrypted onchain. After the third fill, further attempts silently fail to decrement further; the enforcement is real and verifiable, but the exact refill count was never exposed to anyone watching the chain. This is the clearest demonstration of why FHE — not a plaintext counter, not an off-chain database — is the right tool here: the enforcement and the confidentiality are the same mechanism, not two separate systems bolted together.

---

## How RxZero Works

RxZero has three participants: a doctor, a patient, and a pharmacist.

**For the doctor:**
Connect a wallet, fill in the patient's address, drug code, dosage, and refill count. Submitting encrypts all three values client-side before they ever leave the browser, then issues the prescription onchain. A prescription ID is returned.

**For the patient:**
Connect a wallet, enter the prescription ID. The app requests a signed, user-scoped decryption of your own record via Zama's relayer — only you, as the address explicitly granted access, can complete this successfully.

**For the pharmacist:**
Connect a wallet, enter the prescription ID, fulfill it. The contract checks the encrypted refill count, decrements it if a refill remains and grants the fulfilling pharmacist decrypt access to that record's drug code and dosage — enough to dispense correctly nothing more.

---

## What FHE Actually Does Here

FHE is load-bearing in RxZero — not decorative. The contract performs real computation on ciphertext never decrypting onchain:

| Operation | What it does | Why it matters |
|---|---|---|
| `FHE.fromExternal` | Converts a client-encrypted input into a usable onchain ciphertext, with a proof it's well-formed | The doctor's submitted values are encrypted before they ever reach the chain |
| `FHE.gt` | Compares the encrypted refill counter to zero, producing an encrypted boolean | Refill eligibility is checked without decrypting the counter |
| `FHE.select` | Conditionally decrements the encrypted counter based on the encrypted boolean, without branching in plaintext | The decrement either happens or doesn't, but which branch executed is never observable onchain |
| `FHE.allow` | Grants a specific address permanent decrypt rights on a specific ciphertext | Patients get standing access to their own records; pharmacists get record-scoped access after fulfilling |
| `FHE.allowThis` | Lets the contract itself retain the right to keep operating on a ciphertext in future transactions | Needed so `refillsRemaining` can keep being read and decremented across multiple fulfillments |

---

## Privacy Boundary

| Stays private (encrypted onchain, decrypt-gated) | Public (onchain, plaintext) |
|---|---|
| Drug code | Prescription ID |
| Dosage | Which address holds a given prescription ID |
| Refill count remaining | That a fulfillment transaction occurred (not its effect) |
| — | The deployed contract address and doctor address |

The contract stores no diagnosis, no medical history, and no reason for the prescription that data is simply never collected independent of the encryption layer.

---

## Architecture

```
DOCTOR (issues)
  → client-side encryption via Zama SDK
  → FHE.fromExternal + proof verification onchain
  → RxZeroFHE.sol: issuePrescription()
  → ciphertext handles stored onchain (drugCode, dosage, refillsRemaining)
  → FHE.allow(patient) + FHE.allowThis() granted
       ↓
Sepolia Testnet (encrypted prescription record stored)
       ↓
PATIENT (views)
  → connects wallet, requests user-decrypt via Zama relayer
  → signed permit proves the requester is the authorized address
  → relayer coordinates with Zama's KMS/coprocessor network off-chain
  → cleartext returned directly to the browser, never touching the chain
       ↓
PHARMACIST (fulfills)
  → RxZeroFHE.sol: fulfillPrescription()
  → FHE.gt(refillsRemaining, 0) computed on ciphertext
  → FHE.select conditionally decrements, still encrypted
  → FHE.allow(pharmacist) granted, scoped to this record's drugCode/dosage only
  → pharmacist requests user-decrypt of drugCode/dosage via the same relayer flow
       ↓
Sepolia Testnet (refill count updated, still encrypted; fulfillment event emitted)
```

---

## Technical Stack

**Smart Contract**
- Language: Solidity ^0.8.24
- Framework: Foundry
- FHE library: `@fhevm/solidity` (Zama Protocol)
- Config: `SepoliaConfig` for testnet deployment
- Deployed via a dedicated throwaway deployer key, never a personal wallet

**Frontend**
- Framework: Next.js (App Router)
- Wallet/chain: wagmi, viem, RainbowKit
- FHE client: `@zama-fhe/sdk`, `@zama-fhe/react-sdk` (relayer-based encrypt/decrypt flow, TanStack Query-backed hooks)
- Styling: Tailwind CSS
- Built on `zama-ai/fhevm-react-template` as a base scaffold, adapted from its example contract pattern to RxZero's own contract and views

**Local development**
- Anvil (via Foundry) with a cleartext FHEVM host for fast local iteration — no real relayer/KMS roundtrip needed locally
- `RelayerWeb` used on Sepolia for the real relayer/KMS decrypt flow

---

## Contract Addresses

| Contract | Address | Network |
|---|---|---|
| RxZeroFHE | `0xDEd62579803Bd9F09121538c7C5483Daec47F793` | Sepolia Testnet |

**Deployment transaction:** `0xc4dfc199ba0a365a03800b07283e39b3ed580652475372e29d8aa8a1b95802a1`
**Doctor / deployer address:** `0x386D96843278E72052738e2d19C8e0823a2Ec767`
**Deployment block:** `11228397`

View on Etherscan:
https://sepolia.etherscan.io/address/0xDEd62579803Bd9F09121538c7C5483Daec47F793

---

## Verified On-Chain Results

These are real, independently-verified transactions on Sepolia — not simulated, and not just trusted from a deploy log.

- ✅ Contract deployed — bytecode confirmed present via `cast code`
- ✅ `doctor()` correctly returns the deployer address
- ✅ `nextId()` correctly initializes to 0
- ✅ Full local flow verified prior to Sepolia deployment: `issuePrescription` → `fulfillPrescription` × 4, refill count decrypts as 3 → 2 → 1 → 0 → 0 (correctly plateaus after refills are exhausted, no revert on the over-limit attempt)
- ✅ ACL negative test confirmed: an address with no grant on a given prescription record fails user-decryption with an explicit authorization error — this is enforced by the protocol's access-control list, not hidden by the frontend

---

## Hackathon Design Decisions

**Why FHEVM over a plaintext registry?**
A plaintext refill counter alone would prevent double-filling but would expose drug identity, dosage, and refill status to anyone reading the chain. FHE lets both properties — enforceable state and confidentiality — coexist in the same contract, which is the actual reason this system needs FHE rather than ordinary Solidity.

**Why record-scoped `FHE.allow` for the pharmacist instead of a time-boxed grant?**
An earlier design used `FHE.allowTransient`, intending pharmacist access to expire the instant the fulfillment transaction ended. Investigation of the ACL contract source showed this is architecturally incompatible with any *off-chain* decrypt request (which is how both the local and Sepolia relayer actually authorize decryption) — transient grants live in EVM transient storage, wiped before any subsequent off-chain call could ever check them. The corrected design grants the pharmacist permanent decrypt rights, but scoped strictly to the one record they fulfilled — not a blanket grant across a patient's history. This is a real, defensible privacy boundary, described accurately rather than oversold.

**Why a single-doctor caller model for this submission?**
`fulfillPrescription` currently requires the caller to be the doctor address (who triggers fulfillment on the pharmacist's behalf, passing the pharmacist's address as a parameter for the decrypt grant), rather than supporting a separate, independently-authenticated pharmacist role. This was a deliberate scope reduction to ship a fully working, verified system within the submission deadline. See *Roadmap* for the natural next step.

---

## Known Limitations

RxZero is a hackathon submission. These are honest gaps, not hidden ones:

- **Single-doctor model.** Only the deployer address can issue or trigger fulfillment of prescriptions in this version — there is no doctor registry or multi-doctor whitelist yet.
- **No revocation.** Zama's current ACL model grants (`FHE.allow`) are additive and permanent — there is no path to later revoke a pharmacist's record-scoped decrypt access once granted.
- **No doctor-identity privacy.** The doctor's address (the deployer) is public. FHE protects the prescription's contents, not who issued it.
- **Not audited.** Do not use with real patient data.

---

## Roadmap

- **Pharmacist role registry:** independently-authenticated pharmacist addresses, able to call `fulfillPrescription` directly rather than through the doctor
- **Multi-doctor support:** a doctor whitelist/registry instead of a single deployer address
- **Cross-pharmacy refill sync:** extending the encrypted-counter model to prevent double-filling across independently-operated pharmacies, not just repeated fills against the same contract
- **Mainnet deployment:** after security review and a real doctor/pharmacist authentication model

---

## Local Development

**Prerequisites**
- Node.js (v20+)
- pnpm
- Foundry (`forge`, `anvil`, `cast`)

**Clone and install:**
```bash
git clone https://github.com/Benita2001/RxZero
cd RxZero
pnpm install
pnpm contracts:install
```

**Run locally (two terminals):**
```bash
# Terminal 1 — local chain + FHEVM cleartext host + contract deploy
pnpm chain

# Terminal 2 — frontend
pnpm start
# Opens at http://localhost:3000 (or next available port)
```

Add the local network to MetaMask: RPC `http://127.0.0.1:8545`, chain ID `31337`.

**Deploy to Sepolia:**
```bash
# requires SEPOLIA_RPC_URL and DEPLOYER_PRIVATE_KEY in .env.local
./scripts/deploy-sepolia.sh
```

---

## Project Structure

```
RxZero/
├── packages/
│   ├── foundry/
│   │   ├── src/RxZeroFHE.sol           # the contract
│   │   └── script/DeployRxZeroFHE.s.sol
│   └── nextjs/
│       ├── components/rxzero/
│       │   ├── DoctorView.tsx
│       │   ├── PatientView.tsx
│       │   └── PharmacistView.tsx
│       ├── hooks/rxzero/
│       │   ├── useIssuePrescription.tsx
│       │   ├── useViewPrescription.tsx
│       │   └── useFulfillPrescription.tsx
│       └── contracts/RxZeroFHE.ts       # generated ABI + deployment addresses
├── scripts/
│   ├── chain.sh
│   ├── deploy-localhost.sh
│   └── deploy-sepolia.sh
└── README.md
```

---

## What RxZero Does Not Do

- Does not store any diagnosis, medical history, or reason for prescription on-chain this data is simply never collected
- Does not reveal drug identity, dosage, or refill count to the public chain
- Does not guarantee production security (not audited)
- Does not yet support independent pharmacist authentication (see *Known Limitations*)
- Does not support revoking a decrypt grant once made

---

## Built By

Benita — AI engineer, Web3 builder, pharmacy graduate.

Twitter/X: [@0x_beni_](https://twitter.com/0x_beni_)

The pharmacy background informed every design decision. This is a problem I understand from the inside.

---

## License

MIT — see LICENSE file.

---

*Built for the Zama Developer Program, Mainnet Season 3 — Builder Track · July 2026*
