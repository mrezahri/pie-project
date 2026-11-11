import { useEffect, useRef, type RefObject } from "react";

type QrScannerHandlers = {
  /** Called with a valid six-digit pickup code read from the camera. */
  onCode: (code: string) => void;
  /** Called when the camera could not be opened. */
  onError: () => void;
  /** Called when the target video element is not mounted. */
  onUnavailable: () => void;
};

/**
 * Streams the rear camera into `videoRef` while `enabled`, decoding QR codes.
 * Handlers are held in a ref so the camera only restarts when `enabled` flips,
 * not on every render.
 */
export function useQrScanner(
  options: { enabled: boolean; videoRef: RefObject<HTMLVideoElement | null> } & QrScannerHandlers,
): void {
  const { enabled, videoRef } = options;
  const handlers = useRef<QrScannerHandlers>(options);
  handlers.current = options;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let stopScanner: (() => void) | undefined;
    const video = videoRef.current;
    if (!video) {
      handlers.current.onUnavailable();
      return;
    }
    void (async () => {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (!active) return;
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" } } },
          video,
          (result) => {
            const code = result?.getText().trim();
            if (!active || !code || !/^\d{6}$/.test(code)) return;
            handlers.current.onCode(code);
          },
        );
        if (!active) controls.stop();
        else stopScanner = () => controls.stop();
      } catch {
        if (active) handlers.current.onError();
      }
    })();
    return () => {
      active = false;
      stopScanner?.();
      video.pause();
      if (video.srcObject instanceof MediaStream) {
        video.srcObject.getTracks().forEach((track) => track.stop());
      }
      video.srcObject = null;
    };
  }, [enabled, videoRef]);
}
