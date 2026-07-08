"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAllow, useIsAllowed, useUserDecrypt } from "@zama-fhe/react-sdk";
import { ZERO_HANDLE } from "@zama-fhe/sdk";
import { useAccount, useChainId, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { RxZeroFHE } from "~~/contracts/RxZeroFHE";
import { deploymentFor } from "~~/utils/contract";

type PrescriptionTuple = readonly [`0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`, boolean];

/**
 * Pharmacist-side hook: calls fulfillPrescription, then immediately attempts
 * to user-decrypt drugCode/dosage in the same flow. This only succeeds if the
 * connected wallet is the same address passed as `pharmacist` to
 * fulfillPrescription — that's the address the contract's FHE.allow targets.
 */
export const useFulfillPrescription = () => {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  const rxZeroFHE = useMemo(() => deploymentFor(RxZeroFHE, chainId), [chainId]);
  const hasContract = Boolean(rxZeroFHE?.address && rxZeroFHE?.abi);

  const [message, setMessage] = useState("");
  const [isFulfilling, setIsFulfilling] = useState(false);
  const [fulfilledId, setFulfilledId] = useState<bigint | undefined>(undefined);
  const [decryptEnabled, setDecryptEnabled] = useState(false);

  const { writeContractAsync } = useWriteContract();

  const readResult = useReadContract({
    address: hasContract ? rxZeroFHE!.address : undefined,
    abi: hasContract ? rxZeroFHE!.abi : undefined,
    functionName: "prescriptions" as const,
    args: fulfilledId !== undefined ? [fulfilledId] : undefined,
    query: {
      enabled: Boolean(hasContract && fulfilledId !== undefined),
      refetchOnWindowFocus: false,
    },
  });

  const rx = readResult.data as PrescriptionTuple | undefined;
  const [, drugCodeHandle, dosageHandle, , exists] = rx ?? [undefined, undefined, undefined, undefined, false];

  const decryptHandles = useMemo(() => {
    if (!exists || !rxZeroFHE?.address) return [];
    return [drugCodeHandle, dosageHandle]
      .filter((h): h is `0x${string}` => Boolean(h) && h !== ZERO_HANDLE)
      .map(handle => ({ handle, contractAddress: rxZeroFHE.address as `0x${string}` }));
  }, [exists, drugCodeHandle, dosageHandle, rxZeroFHE?.address]);

  const { mutate: allow, isPending: isAllowing } = useAllow();
  const contractAddr = (rxZeroFHE?.address ?? "0x0") as `0x${string}`;
  const { data: isAllowed } = useIsAllowed({ contractAddresses: [contractAddr] });

  const decrypt = useUserDecrypt(
    { handles: decryptHandles },
    { enabled: decryptEnabled && !!isAllowed && decryptHandles.length > 0 },
  );

  const isDecrypted = decryptHandles.length > 0 && decryptHandles.every(h => decrypt.data?.[h.handle] !== undefined);

  const canFulfill = Boolean(hasContract && isConnected && address && !isFulfilling);

  const fulfillPrescription = useCallback(
    async (id: string, pharmacist: `0x${string}`) => {
      if (!canFulfill || !rxZeroFHE?.address || !publicClient) return;
      setIsFulfilling(true);
      setFulfilledId(undefined);
      setDecryptEnabled(false);
      try {
        const idBigInt = BigInt(id);
        setMessage("Sending fulfillPrescription transaction...");
        const hash = await writeContractAsync({
          address: rxZeroFHE.address,
          abi: rxZeroFHE.abi,
          functionName: "fulfillPrescription",
          args: [idBigInt, pharmacist],
          gas: 15_000_000n,
        });
        setMessage("Waiting for confirmation...");
        await publicClient.waitForTransactionReceipt({ hash });

        setMessage("Fulfilled. Attempting to decrypt drugCode/dosage as the pharmacist...");
        setFulfilledId(idBigInt);
        setDecryptEnabled(true);
      } catch (e) {
        setMessage(`fulfillPrescription failed: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setIsFulfilling(false);
      }
    },
    [canFulfill, rxZeroFHE, publicClient, writeContractAsync],
  );

  // Fires the EIP-712 session authorization automatically once the fulfill
  // tx has confirmed, so the decrypt attempt proceeds without an extra click.
  useEffect(() => {
    if (decryptEnabled && fulfilledId !== undefined && !isAllowed && !isAllowing && rxZeroFHE?.address) {
      allow([rxZeroFHE.address]);
    }
  }, [decryptEnabled, fulfilledId, isAllowed, isAllowing, allow, rxZeroFHE?.address]);

  useEffect(() => {
    if (decrypt.error) {
      setMessage(`Decrypt failed: ${decrypt.error.message}`);
    } else if (isDecrypted) {
      setMessage(
        "Decrypted — pharmacist has (permanent, record-scoped) access to this prescription's drug and dosage.",
      );
    }
  }, [decrypt.error, isDecrypted]);

  return {
    canFulfill,
    isFulfilling,
    fulfillPrescription,
    fulfilledId,
    isDecrypting: decrypt.isFetching,
    isDecrypted,
    drugCode: drugCodeHandle ? decrypt.data?.[drugCodeHandle] : undefined,
    dosage: dosageHandle ? decrypt.data?.[dosageHandle] : undefined,
    error: decrypt.error,
    message,
  };
};
