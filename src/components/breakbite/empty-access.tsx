import { ArrowRight, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shown inside a role workspace when the signed-in account lacks the role. */
export function EmptyAccess({ text, onSignIn }: { text: string; onSignIn: () => void }) {
  return (
    <div className="bb-empty bb-empty-wide">
      <ShieldCheck />
      <strong>{text}</strong>
      <Button variant="brand" onClick={onSignIn}>
        Sign in
        <ArrowRight />
      </Button>
    </div>
  );
}
