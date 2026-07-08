"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAllow, useIsAllowed, useUserDecrypt } from "@zama-fhe/react-sdk";
import { ZERO_HANDLE } from "@zama-fhe/sdk";
import { useAccount, useChainId, useReadContract } from "wagmi";
import { RxZeroFHE } from "~~/contracts/RxZeroFHE";
import { deploymentFor } from "~~/utils/contract";

type PrescriptionTuple = readonly [`0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`, boolean];

/**
 * Patient-side hook: reads the on-chain prescription record for `id`, then
 * user-decrypts drugCode/dosage/refillsRemaining. Decryption only succeeds
 * if the connected wallet is the patient the doctor granted FHE.allow to —
 * any other wallet gets a permission error from the relayer, proving the
 * on-chain ACL (not just the UI) is what gates access.
 */
export const useViewPrescription = (id: string) => {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const rxZeroFHE = useMemo(() => deploymentFor(RxZeroFHE, chainId), [chainId]);
  const hasContract = Boolean(rxZeroFHE?.address && rxZeroFHE?.abi);

  const idBigInt = useMemo(() => {
    if (!/^\d+$/.test(id)) return undefined;
    return BigInt(id);
  }, [id]);

  const [message, setMessage] = useState("");
  const [decryptEnabled, setDecryptEnabled] = useState(false);

  useEffect(() => {
    setDecryptEnabled(false);
    setMessage("");
  }, [id]);

  const readResult = useReadContract({
    address: hasContract ? rxZeroFHE!.address : undefined,
    abi: hasContract ? rxZeroFHE!.abi : undefined,
    functionName: "prescriptions" as const,
    args: idBigInt !== undefined ? [idBigInt] : undefined,
    query: {
      enabled: Boolean(hasContract && isConnected && idBigInt !== undefined),
      refetchOnWindowFocus: false,
    },
  });

  const rx = readResult.data as PrescriptionTuple | undefined;
  const [rxPatient, drugCodeHandle, dosageHandle, refillsHandle, exists] = rx ?? [
    undefined,
    undefined,
    undefined,
    undefined,
    false,
  ];

  const decryptHandles = useMemo(() => {
    if (!exists || !rxZeroFHE?.address) return [];
    return [drugCodeHandle, dosageHandle, refillsHandle]
      .filter((h): h is `0x${string}` => Boolean(h) && h !== ZERO_HANDLE)
      .map(handle => ({ handle, contractAddress: rxZeroFHE.address as `0x${string}` }));
  }, [exists, drugCodeHandle, dosageHandle, refillsHandle, rxZeroFHE?.address]);

  const { mutate: allow, isPending: isAllowing } = useAllow();
  const contractAddr = (rxZeroFHE?.address ?? "0x0") as `0x${string}`;
  const { data: isAllowed } = useIsAllowed({ contractAddresses: [contractAddr] });

  const decrypt = useUserDecrypt(
    { handles: decryptHandles },
    { enabled: decryptEnabled && !!isAllowed && decryptHandles.length > 0 },
  );

  const isDecrypted = decryptHandles.length > 0 && decryptHandles.every(h => decrypt.data?.[h.handle] !== undefined);
  const isDecrypting = decrypt.isFetching;

  const canDecrypt = Boolean(
    hasContract &&
      isConnected &&
      address &&
      exists &&
      decryptHandles.length > 0 &&
      !isDecrypted &&
      !isDecrypting &&
      !isAllowing,
  );

  const viewPrescription = useCallback(() => {
    if (!canDecrypt || !rxZeroFHE?.address) return;
    setDecryptEnabled(true);
    if (!isAllowed) {
      setMessage("Authorizing decryption (sign the prompt in your wallet)...");
      allow([rxZeroFHE.address]);
      return;
    }
    setMessage("Decrypting prescription...");
  }, [canDecrypt, rxZeroFHE?.address, isAllowed, allow]);

  useEffect(() => {
    if (decrypt.error) {
      setMessage(`Decryption failed: ${decrypt.error.message}`);
    } else if (isDecrypted) {
      setMessage("Decrypted.");
    }
  }, [decrypt.error, isDecrypted]);

  return {
    exists,
    rxPatient,
    isOwnPrescription: Boolean(address && rxPatient && address.toLowerCase() === rxPatient.toLowerCase()),
    canDecrypt,
    isDecrypted,
    isDecrypting,
    viewPrescription,
    drugCode: drugCodeHandle ? decrypt.data?.[drugCodeHandle] : undefined,
    dosage: dosageHandle ? decrypt.data?.[dosageHandle] : undefined,
    refillsRemaining: refillsHandle ? decrypt.data?.[refillsHandle] : undefined,
    error: decrypt.error,
    message,
    isFetchingRx: readResult.isFetching,
  };
};
