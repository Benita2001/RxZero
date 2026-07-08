"use client";

import { useState } from "react";
import { inputClass, labelClass, primaryButton, sectionClass, successButton, titleClass } from "./styles";
import { useViewPrescription } from "~~/hooks/rxzero/useViewPrescription";

export const PatientView = () => {
  const [id, setId] = useState("");
  const {
    exists,
    rxPatient,
    isOwnPrescription,
    canDecrypt,
    isDecrypted,
    isDecrypting,
    viewPrescription,
    drugCode,
    dosage,
    refillsRemaining,
    error,
    message,
    isFetchingRx,
  } = useViewPrescription(id);

  return (
    <div className="space-y-6">
      <div className={sectionClass}>
        <h3 className={titleClass}>🧑 View My Prescription</h3>
        <div className="space-y-4">
          <div>
            <label className={labelClass}>Prescription ID</label>
            <input className={inputClass} placeholder="0" value={id} onChange={e => setId(e.target.value.trim())} />
          </div>

          {id !== "" && !isFetchingRx && !exists && (
            <p className="text-red-600 text-sm">No prescription found for this ID.</p>
          )}

          {exists && (
            <p className="text-gray-700 text-sm">
              Patient on record: <span className="font-mono">{rxPatient}</span>
              {!isOwnPrescription && (
                <span className="text-amber-700">
                  {" "}
                  — this isn&apos;t your connected wallet; decrypt is expected to fail.
                </span>
              )}
            </p>
          )}

          <button
            className={isDecrypted ? successButton : primaryButton}
            disabled={!canDecrypt}
            onClick={viewPrescription}
          >
            {isDecrypted ? "✅ Decrypted" : isDecrypting ? "⏳ Decrypting..." : "🔓 View My Prescription"}
          </button>
        </div>
      </div>

      {isDecrypted && (
        <div className={sectionClass}>
          <h3 className={titleClass}>💊 Prescription #{id}</h3>
          <div className="space-y-3">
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
            <div className="flex justify-between items-center py-2 px-3 bg-white border border-gray-200">
              <span className="text-gray-800 font-medium">Refills remaining</span>
              <span className="font-mono text-sm font-semibold text-gray-900 bg-gray-100 px-2 py-1 border border-gray-300">
                {refillsRemaining?.toString()}
              </span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className={sectionClass}>
          <h3 className={titleClass}>⛔ Decryption denied</h3>
          <p className="text-red-700 text-sm">
            The relayer rejected this decrypt request — the on-chain ACL only granted decrypt rights to the actual
            patient address, and the connected wallet isn&apos;t it.
          </p>
          <p className="text-gray-600 text-xs mt-2 font-mono">{error.message}</p>
        </div>
      )}

      {message && !error && (
        <div className={sectionClass}>
          <h3 className={titleClass}>💬 Status</h3>
          <p className="text-gray-800">{message}</p>
        </div>
      )}
    </div>
  );
};
