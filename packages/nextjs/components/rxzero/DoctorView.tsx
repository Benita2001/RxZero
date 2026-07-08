"use client";

import { useState } from "react";
import { inputClass, labelClass, primaryButton, sectionClass, titleClass } from "./styles";
import { isAddress } from "viem";
import { useIssuePrescription } from "~~/hooks/rxzero/useIssuePrescription";

export const DoctorView = () => {
  const { canIssue, isIssuing, issuePrescription, lastIssuedId, message } = useIssuePrescription();

  const [patient, setPatient] = useState("");
  const [drugCode, setDrugCode] = useState("");
  const [dosage, setDosage] = useState("");
  const [refillsAllowed, setRefillsAllowed] = useState("");

  const patientValid = isAddress(patient);
  const fieldsValid = patientValid && drugCode !== "" && dosage !== "" && refillsAllowed !== "";

  const handleSubmit = async () => {
    if (!fieldsValid) return;
    await issuePrescription(patient as `0x${string}`, Number(drugCode), Number(dosage), Number(refillsAllowed));
  };

  return (
    <div className="space-y-6">
      <div className={sectionClass}>
        <h3 className={titleClass}>🩺 Issue Prescription</h3>
        <div className="space-y-4">
          <div>
            <label className={labelClass}>Patient address</label>
            <input
              className={inputClass}
              placeholder="0x..."
              value={patient}
              onChange={e => setPatient(e.target.value.trim())}
            />
            {patient !== "" && !patientValid && <p className="text-red-600 text-sm mt-1">Invalid address</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Drug code</label>
              <input
                className={inputClass}
                type="number"
                min={0}
                value={drugCode}
                onChange={e => setDrugCode(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Dosage</label>
              <input
                className={inputClass}
                type="number"
                min={0}
                value={dosage}
                onChange={e => setDosage(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Refills allowed</label>
              <input
                className={inputClass}
                type="number"
                min={0}
                value={refillsAllowed}
                onChange={e => setRefillsAllowed(e.target.value)}
              />
            </div>
          </div>
          <button className={primaryButton} disabled={!canIssue || !fieldsValid} onClick={handleSubmit}>
            {isIssuing ? "⏳ Issuing..." : "💊 Issue Prescription"}
          </button>
        </div>
      </div>

      {lastIssuedId !== undefined && (
        <div className={sectionClass}>
          <h3 className={titleClass}>✅ Issued</h3>
          <p className="text-gray-800">
            Prescription ID:{" "}
            <span className="font-mono font-semibold bg-gray-100 px-2 py-1 border border-gray-300">
              {lastIssuedId.toString()}
            </span>
          </p>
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
