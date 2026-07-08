"use client";

import { useCallback, useMemo, useState } from "react";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { bytesToHex } from "viem";
import { useAccount, useChainId, usePublicClient, useWriteContract } from "wagmi";
import { RxZeroFHE } from "~~/contracts/RxZeroFHE";
import { deploymentFor } from "~~/utils/contract";

/**
 * Doctor-side hook: encrypts drugCode/dosage/refillsAllowed and calls
 * issuePrescription. The new prescription id isn't available from the write
 * receipt (no event is emitted), so it's derived by reading nextId() right
 * after the transaction confirms — safe here since only the doctor issues.
 */
export const useIssuePrescription = () => {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  const rxZeroFHE = useMemo(() => deploymentFor(RxZeroFHE, chainId), [chainId]);
  const hasContract = Boolean(rxZeroFHE?.address && rxZeroFHE?.abi);

  const [message, setMessage] = useState("");
  const [isIssuing, setIsIssuing] = useState(false);
  const [lastIssuedId, setLastIssuedId] = useState<bigint | undefined>(undefined);

  const encrypt = useEncrypt();
  const { writeContractAsync } = useWriteContract();

  const canIssue = Boolean(hasContract && isConnected && address && !isIssuing);

  const issuePrescription = useCallback(
    async (patient: `0x${string}`, drugCode: number, dosage: number, refillsAllowed: number) => {
      if (!canIssue || !rxZeroFHE?.address || !address || !publicClient) return;
      setIsIssuing(true);
      setLastIssuedId(undefined);
      try {
        setMessage("Encrypting drugCode, dosage, and refillsAllowed...");
        const enc = await encrypt.mutateAsync({
          values: [
            { value: BigInt(drugCode), type: "euint32" },
            { value: BigInt(dosage), type: "euint32" },
            { value: BigInt(refillsAllowed), type: "euint32" },
          ],
          contractAddress: rxZeroFHE.address,
          userAddress: address,
        });

        setMessage("Sending issuePrescription transaction...");
        const hash = await writeContractAsync({
          address: rxZeroFHE.address,
          abi: rxZeroFHE.abi,
          functionName: "issuePrescription",
          args: [
            patient,
            bytesToHex(enc.handles[0]!),
            bytesToHex(enc.handles[1]!),
            bytesToHex(enc.handles[2]!),
            bytesToHex(enc.inputProof),
          ],
          gas: 15_000_000n,
        });
        setMessage("Waiting for confirmation...");
        await publicClient.waitForTransactionReceipt({ hash });

        const newNextId = await publicClient.readContract({
          address: rxZeroFHE.address,
          abi: rxZeroFHE.abi,
          functionName: "nextId",
        });
        const newId = (newNextId as bigint) - 1n;
        setLastIssuedId(newId);
        setMessage(`Prescription #${newId} issued.`);
      } catch (e) {
        setMessage(`issuePrescription failed: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setIsIssuing(false);
      }
    },
    [canIssue, rxZeroFHE, address, publicClient, encrypt, writeContractAsync],
  );

  return {
    contractAddress: rxZeroFHE?.address,
    canIssue,
    isIssuing,
    issuePrescription,
    lastIssuedId,
    message,
  };
};
