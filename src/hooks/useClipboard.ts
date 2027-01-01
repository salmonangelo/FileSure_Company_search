import { useCallback, useEffect, useRef, useState } from "react";

export interface UseClipboardResult {
  copiedValue: string | null;
  announcement: string;
  copyError: string | null;
  copy: (value: string, label?: string) => Promise<boolean>;
}

const RESET_DELAY_MS = 2000;

function fallbackCopyText(value: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export function useClipboard(): UseClipboardResult {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [copyError, setCopyError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const copy = useCallback(
    async (value: string, label = "Identifier"): Promise<boolean> => {
      clearTimer();
      setCopyError(null);

      let succeeded = false;
      try {
        if (
          typeof navigator !== "undefined" &&
          navigator.clipboard &&
          typeof navigator.clipboard.writeText === "function"
        ) {
          await navigator.clipboard.writeText(value);
          succeeded = true;
        } else {
          succeeded = fallbackCopyText(value);
        }
      } catch {
        succeeded = fallbackCopyText(value);
      }

      if (!succeeded) {
        setCopiedValue(null);
        setCopyError(`Unable to copy ${label}. Please copy manually.`);
        setAnnouncement(`Unable to copy ${label} ${value}`);
        return false;
      }

      setCopiedValue(value);
      setAnnouncement(`${label} ${value} copied to clipboard`);
      timerRef.current = window.setTimeout(() => {
        setCopiedValue(null);
        timerRef.current = null;
      }, RESET_DELAY_MS);
      return true;
    },
    [clearTimer]
  );

  return {
    copiedValue,
    announcement,
    copyError,
    copy,
  };
}
