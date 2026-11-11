import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { StorefrontContext } from "../use-storefront";

// Admin unlock dialog — extracted from the storefront route shell. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function AdminUnlockDialog(ctx: StorefrontContext) {
  const {
    adminUnlockOpen,
    setAdminUnlockOpen,
    adminCodeInput,
    setAdminCodeInput,
    password,
    t,
    account,
    admin,
    unlockAdminMutation,
  } = ctx;
  return adminUnlockOpen ? (
    <div
      className="bb-modal-backdrop"
      role="presentation"
      onClick={() => setAdminUnlockOpen(false)}
    >
      <section
        className="bb-scanner-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Admin unlock"
        onClick={(event) => event.stopPropagation()}
        style={{ maxWidth: 380 }}
      >
        <div className="bb-drawer-head">
          <h2>Admin unlock</h2>
          <Button
            variant="icon"
            size="icon"
            aria-label={t.close}
            onClick={() => setAdminUnlockOpen(false)}
          >
            <X />
          </Button>
        </div>
        <form
          className="bb-student-claim"
          onSubmit={(event) => {
            event.preventDefault();
            unlockAdminMutation.mutate({ data: { code: adminCodeInput } });
          }}
        >
          <p className="bb-auth-note">
            Enter the admin code to unlock the admin panel for this account.
          </p>
          <label>
            Admin code
            <Input
              required
              autoFocus
              type="password"
              placeholder="Admin code"
              value={adminCodeInput}
              onChange={(event) => setAdminCodeInput(event.target.value)}
            />
          </label>
          <Button variant="brand" type="submit" disabled={unlockAdminMutation.isPending}>
            Unlock
            <ArrowRight />
          </Button>
        </form>
      </section>
    </div>
  ) : null;
}
