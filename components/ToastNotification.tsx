"use client";

import { useEffect } from "react";
import { CheckCircle2, Info, XCircle } from "lucide-react";
import { useT } from "@/context/LanguageContext";

interface ToastNotificationProps {
  message: string;
  type?: "success" | "error" | "info";
  onDismiss?: () => void;
  onClose?: () => void;
  duration?: number;
}

export default function ToastNotification({
  message,
  type = "info",
  onDismiss,
  onClose,
  duration = 2800,
}: ToastNotificationProps) {
  const { tx } = useT();
  const dismiss = onDismiss || onClose;

  useEffect(() => {
    if (!message || !dismiss) return;
    const timer = window.setTimeout(dismiss, duration);
    return () => window.clearTimeout(timer);
  }, [message, duration, dismiss]);

  if (!message) return null;

  const Icon = type === "success" ? CheckCircle2 : type === "error" ? XCircle : Info;
  return (
    <div
      role="status"
      className="fixed left-1/2 top-5 z-[110] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#E4D5C3] bg-white px-4 py-3 text-[#2A1A10] shadow-xl"
    >
      <Icon
        className={`h-5 w-5 shrink-0 ${type === "success" ? "text-[#2F6B4F]" : type === "error" ? "text-red-500" : "text-[#C2410C]"}`}
      />
      <p className="flex-1 text-sm font-semibold">{tx(message)}</p>
      {dismiss ? (
        <button type="button" onClick={dismiss} aria-label="Dismiss notification" className="cursor-pointer text-lg font-bold text-[#8A7565] hover:text-[#C2410C]">
          &times;
        </button>
      ) : null}
    </div>
  );
}
