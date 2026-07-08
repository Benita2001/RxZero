"use client";

import { useEffect, useState } from "react";
import { inputClass, labelClass, primaryButton, secondaryButton, sectionClass, titleClass } from "./styles";
import { isAddress } from "viem";
import { useAccount } from "wagmi";
import { useFulfillPrescription } from "~~/hooks/rxzero/useFulfillPrescription";

export const PharmacistView = () => {
  const { address } = useAccount();
  const [id, setId] = useState("");
  const [pharmacist, setPharmacist] = useState("");
  const [pharmacistTouched, setPharmacistTouched] = useState(false);

  // Keep the field synced to the connected wallet across account switches —
  // only stop once the user deliberately types a different address. Without
  // this, switching MetaMask accounts after the field auto-filled leaves a
  // stale address on-chain: fulfillPrescription grants FHE.allow to whoever
  // was in this field, not to whichever wallet later attempts the decrypt.
  useEffect(() => {
    if (address && !pharmacistTouched) setPharmacist(address);
  }, [address, pharmacistTouched]);

  const {
    canFulfill,
    isFulfilling,
    fulfillPrescription,
    fulfilledId,
    isDecrypting,
    isDecrypted,
    drugCode,
    dosage,
    error,
    message,
  } = useFulfillPrescription();

  const pharmacistValid = isAddress(pharmacist);
  const idValid = /^\d+$/.test(id);
  const fieldsValid = pharmacistValid && idValid;
  const pharmacistIsSelf = address && pharmacist.toLowerCase() === address.toLowerCase();

  return (
    <div className="space-y-6">
      <div className={sectionClass}>
        <h3 className={titleClass}>💉 Fulfill Prescription</h3>
        <div className="space-y-4">
          <div>
            <label className={labelClass}>Prescription ID</label>
            <input className={inputClass} placeholder="0" value={id} onChange={e => setId(e.target.value.trim())} />
          </div>
          <div>
            <label className={labelClass}>Pharmacist address</label>
            <input
              className={inputClass}
              placeholder="0x..."
              value={pharmacist}
              onChange={e => {
                setPharmacistTouched(true);
                setPharmacist(e.target.value.trim());
              }}
            />
            {!pharmacistIsSelf && (
              <p className="text-amber-700 text-sm mt-1">
                Decrypt-after-fulfill only succeeds if this matches your connected wallet — that&apos;s who receives the
                on-chain grant.
              </p>
            )}
          </div>
          <button
            className={secondaryButton}
            disabled={!canFulfill || !fieldsValid}
            onClick={() => fulfillPrescription(id, pharmacist as `0x${string}`)}
          >
            {isFulfilling ? "⏳ Fulfilling..." : "✅ Fulfill"}
          </button>
        </div>
      </div>

      {fulfilledId !== undefined && (
        <div className={sectionClass}>
          <h3 className={titleClass}>🔎 Post-fulfillment decrypt attempt</h3>
          <p className="text-gray-700 text-sm mb-3">
            Immediately after fulfilling, this view attempts to decrypt drugCode/dosage for prescription #
            {fulfilledId.toString()} as the connected wallet.
          </p>
          <button className={primaryButton} disabled>
            {isDecrypting ? "⏳ Decrypting..." : isDecrypted ? "✅ Decrypted" : "..."}
          </button>

          {isDecrypted && (
            <div className="space-y-3 mt-4">
              <div className="flex justify-between items-center py-2 px-3 bg-white border border-gray-200">
                <span className="text-gray-800 font-medium">Drug code</span>
                <span className="font-mono text-sm font-semibold text-gray-900 bg-gray-100 px-2 py-1 border border-gray-300">
                  {drugCode?.toString()}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 px-3 bg-white border border-gray-200">
                <span className="text-gray-800 font-medium">Dosage</span>
                <span className="font-mono text-sm font-semibold text-gray-900 bg-gray-100 px-2 py-1 border border-gray-300">
                  {dosage?.toString()}
                </span>
              </div>
            </div>
          )}

          {error && <p className="text-red-700 text-sm mt-3 font-mono">Decrypt failed: {error.message}</p>}
        </div>
      )}

      {message && (
        <div className={sectionClass}>
          <h3 className={titleClass}>💬 Status</h3>
          <p className="text-gray-800">{message}</p>
        </div>
      )}
    </div>
  );
};
