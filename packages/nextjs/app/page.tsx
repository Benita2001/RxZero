"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { RainbowKitCustomConnectButton } from "~~/components/helper/RainbowKitCustomConnectButton";
import { DoctorView } from "~~/components/rxzero/DoctorView";
import { PatientView } from "~~/components/rxzero/PatientView";
import { PharmacistView } from "~~/components/rxzero/PharmacistView";
import { primaryButton, secondaryButton } from "~~/components/rxzero/styles";

type Mode = "doctor" | "patient" | "pharmacist";

export default function Home() {
  const { isConnected } = useAccount();
  const [mode, setMode] = useState<Mode>("doctor");

  if (!isConnected) {
    return (
      <div className="flex flex-col gap-8 items-center sm:items-start w-full px-3 md:px-0">
        <div className="max-w-6xl mx-auto p-6 text-gray-900">
          <div className="flex items-center justify-center">
            <div className="bg-white bordershadow-xl p-8 text-center">
              <div className="mb-4">
                <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-900/30 text-amber-400 text-3xl">
                  ⚠️
                </span>
              </div>
              <h2 className="text-2xl font-extrabold text-gray-900 mb-2">Wallet not connected</h2>
              <p className="text-gray-700 mb-6">
                Connect your wallet to use the RxZero confidential prescription demo.
              </p>
              <div className="flex items-center justify-center">
                <RainbowKitCustomConnectButton />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 items-center sm:items-start w-full px-3 md:px-0">
      <div className="max-w-6xl mx-auto p-6 space-y-6 text-gray-900 w-full">
        <div className="text-center mb-8 text-black">
          <h1 className="text-3xl font-bold mb-2">RxZero — Confidential Prescriptions</h1>
          <p className="text-gray-600">Doctor issues, patient decrypts their own, pharmacist fulfills.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className={mode === "doctor" ? primaryButton : secondaryButton} onClick={() => setMode("doctor")}>
            🩺 Doctor
          </button>
          <button className={mode === "patient" ? primaryButton : secondaryButton} onClick={() => setMode("patient")}>
            🧑 Patient
          </button>
          <button
            className={mode === "pharmacist" ? primaryButton : secondaryButton}
            onClick={() => setMode("pharmacist")}
          >
            💉 Pharmacist
          </button>
        </div>

        {mode === "doctor" && <DoctorView />}
        {mode === "patient" && <PatientView />}
        {mode === "pharmacist" && <PharmacistView />}
      </div>
    </div>
  );
}
