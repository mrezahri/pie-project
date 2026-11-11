import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { StorefrontContext } from "../use-storefront";

// QR scanner dialog — extracted from the storefront route shell. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function QrScannerDialog(ctx: StorefrontContext) {
  const { scannerOpen, setScannerOpen, videoRef, t } = ctx;
  return scannerOpen ? (
    <div className="bb-modal-backdrop" role="presentation" onClick={() => setScannerOpen(false)}>
      <section
        className="bb-scanner-panel"
        role="dialog"
        aria-modal="true"
        aria-label={t.scanQr}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bb-drawer-head">
          <h2>{t.scanQr}</h2>
          <Button
            variant="icon"
            size="icon"
            aria-label={t.close}
            onClick={() => setScannerOpen(false)}
          >
            <X />
          </Button>
        </div>
        <p>{t.cameraHint}</p>
        <video ref={videoRef} className="bb-scanner-video" playsInline muted />
        <Button variant="outline" onClick={() => setScannerOpen(false)}>
          {t.close}
        </Button>
      </section>
    </div>
  ) : null;
}
