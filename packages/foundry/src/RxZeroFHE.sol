// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, ebool, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title RxZeroFHE - a confidential prescription contract
/// @notice Doctors issue prescriptions with encrypted drug code, dosage and refill count.
/// Patients hold permanent decrypt rights on their own prescription data. Pharmacists are
/// granted permanent decrypt rights on drugCode/dosage, but scoped to only the specific
/// prescription record they fulfilled — never a blanket grant across a patient's history.
contract RxZeroFHE is ZamaEthereumConfig {
    struct Prescription {
        address patient;
        euint32 drugCode;
        euint32 dosage;
        euint32 refillsRemaining;
        bool exists;
    }

    address public immutable doctor;
    uint256 public nextId;
    mapping(uint256 => Prescription) public prescriptions;

    constructor(address _doctor) {
        doctor = _doctor;
    }

    /// @notice Issues a new confidential prescription for a patient.
    /// @dev Only the doctor may issue prescriptions. The patient is granted permanent
    /// decrypt rights (FHE.allow) on all three encrypted fields, and the contract grants
    /// itself permanent rights (FHE.allowThis) so it can keep operating on these
    /// ciphertexts in fulfillPrescription later.
    function issuePrescription(
        address patient,
        externalEuint32 drugCode,
        externalEuint32 dosage,
        externalEuint32 refillsAllowed,
        bytes calldata proof
    ) external returns (uint256) {
        require(msg.sender == doctor, "not doctor");

        euint32 encDrugCode = FHE.fromExternal(drugCode, proof);
        euint32 encDosage = FHE.fromExternal(dosage, proof);
        euint32 encRefills = FHE.fromExternal(refillsAllowed, proof);

        uint256 id = nextId++;
        prescriptions[id] = Prescription({
            patient: patient,
            drugCode: encDrugCode,
            dosage: encDosage,
            refillsRemaining: encRefills,
            exists: true
        });

        FHE.allowThis(encDrugCode);
        FHE.allow(encDrugCode, patient);

        FHE.allowThis(encDosage);
        FHE.allow(encDosage, patient);

        FHE.allowThis(encRefills);
        FHE.allow(encRefills, patient);

        return id;
    }

    /// @notice Fulfills one refill of a prescription, decrementing refillsRemaining if any remain.
    /// @dev MVP simplification: the doctor triggers fulfillment on behalf of the pharmacist
    /// rather than a separate whitelisted pharmacist role. refillsRemaining is decremented
    /// homomorphically via FHE.select so the contract never branches on cleartext refill
    /// counts (which would leak information through execution paths / gas usage).
    ///
    /// The pharmacist is granted FHE.allow (not allowTransient) on this prescription's
    /// drugCode and dosage. FHEVM's ACL only checks *persisted* grants when authorizing
    /// off-chain user-decryption (via the relayer/KMS) — allowTransient uses EIP-1153
    /// transient storage, which the EVM wipes at the end of this very transaction, and
    /// emits no event either. That makes it fundamentally unusable for letting the
    /// pharmacist decrypt asynchronously afterward, even a moment later: by the time any
    /// off-chain decrypt request reaches the relayer, the transient grant is already gone.
    /// FHE.allow is the only mechanism that survives past this transaction, and FHEVM's
    /// ACL has no revocation for it (persistedAllowedPairs is append-only) — so this grant
    /// is permanent for the pharmacist on *this record's* drugCode/dosage handles only.
    /// Because these ciphertext handles are unique per prescription, this can never leak
    /// access to any other prescription, including other prescriptions for this patient.
    function fulfillPrescription(uint256 id, address pharmacist) external {
        Prescription storage rx = prescriptions[id];
        require(rx.exists, "prescription does not exist");
        require(msg.sender == doctor, "not doctor");

        ebool canFulfill = FHE.gt(rx.refillsRemaining, FHE.asEuint32(0));
        euint32 decremented = FHE.sub(rx.refillsRemaining, FHE.asEuint32(1));
        euint32 updatedRefills = FHE.select(canFulfill, decremented, rx.refillsRemaining);

        rx.refillsRemaining = updatedRefills;

        FHE.allowThis(updatedRefills);
        FHE.allow(updatedRefills, rx.patient);

        FHE.allow(rx.drugCode, pharmacist);
        FHE.allow(rx.dosage, pharmacist);
    }
}
