import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import lunchPhoto from "@/assets/breakbite-lunch.jpg";

import type { StorefrontContext } from "../use-storefront";

// Sign-in / link-student modal — extracted from the storefront route shell. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function AuthModal(ctx: StorefrontContext) {
  const {
    authOpen,
    setAuthOpen,
    authMode,
    setAuthMode,
    authView,
    email,
    setEmail,
    password,
    setPassword,
    fullName,
    setFullName,
    classTag,
    setClassTag,
    studentId,
    setStudentId,
    phone,
    setPhone,
    t,
    account,
    profile,
    claimMutation,
    handleAccountForm,
    submitClaim,
  } = ctx;
  return authOpen ? (
    <div className="bb-modal-backdrop" role="presentation" onClick={() => setAuthOpen(false)}>
      <section
        className="bb-auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bb-auth-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bb-auth-art">
          <Button
            variant="icon"
            size="icon"
            aria-label={t.close}
            onClick={() => setAuthOpen(false)}
          >
            <X />
          </Button>
          <img src={lunchPhoto} alt="Moroccan campus lunch" width={1600} height={1008} />
          <p className="bb-eyebrow">ISTA HAY HASSANI 1</p>
          <strong>{t.loginTitle}</strong>
        </div>
        <div className="bb-auth-form-wrap">
          {authView === "claim" && account?.profile ? (
            <>
              <div className="bb-auth-title">
                <p className="bb-eyebrow">BREAKBITE ACCOUNT</p>
                <h2 id="bb-auth-title">{t.linkStudent}</h2>
                <p>{t.noAccount}</p>
              </div>
              <form className="bb-student-claim" onSubmit={submitClaim}>
                <label>
                  {t.studentId}
                  <Input
                    required
                    value={studentId}
                    onChange={(event) => setStudentId(event.target.value)}
                  />
                </label>
                <label>
                  {t.fullName}
                  <Input
                    required
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                  />
                </label>
                <label>
                  {t.classTag}
                  <Input
                    required
                    value={classTag}
                    onChange={(event) => setClassTag(event.target.value)}
                  />
                </label>
                <label>
                  {t.phone}
                  <Input value={phone} onChange={(event) => setPhone(event.target.value)} />
                </label>
                <Button variant="brand" type="submit" size="lg" disabled={claimMutation.isPending}>
                  {t.linkStudent}
                  <ArrowRight />
                </Button>
              </form>
              <button className="bb-auth-switch" onClick={() => setAuthOpen(false)}>
                {t.close}
              </button>
            </>
          ) : (
            <>
              <div className="bb-auth-title">
                <p className="bb-eyebrow">BREAKBITE ACCOUNT</p>
                <h2 id="bb-auth-title">{authMode === "signIn" ? t.signIn : t.createAccount}</h2>
                <p>{t.loginHint}</p>
              </div>
              <form className="bb-auth-form" onSubmit={handleAccountForm}>
                {authMode === "signUp" ? (
                  <label>
                    {t.fullName}
                    <Input
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      autoComplete="name"
                    />
                  </label>
                ) : null}
                <label>
                  {t.email}
                  <Input
                    required
                    type="email"
                    placeholder="name@ofppt-edu.ma"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                  />
                </label>
                <label>
                  {t.password}
                  <Input
                    required
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={authMode === "signIn" ? "current-password" : "new-password"}
                  />
                </label>
                <Button variant="brand" type="submit" size="lg">
                  {authMode === "signIn" ? t.continue : t.createAccount}
                  <ArrowRight />
                </Button>
              </form>
              <button
                className="bb-auth-switch"
                onClick={() => setAuthMode(authMode === "signIn" ? "signUp" : "signIn")}
              >
                {authMode === "signIn" ? t.registerMode : t.loginMode}
              </button>
              {account?.profile && !profile?.student_id ? (
                <form className="bb-student-claim" onSubmit={submitClaim}>
                  <Separator />
                  <p>{t.noAccount}</p>
                  <label>
                    {t.studentId}
                    <Input
                      required
                      value={studentId}
                      onChange={(event) => setStudentId(event.target.value)}
                    />
                  </label>
                  <label>
                    {t.fullName}
                    <Input
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                    />
                  </label>
                  <label>
                    {t.classTag}
                    <Input
                      required
                      value={classTag}
                      onChange={(event) => setClassTag(event.target.value)}
                    />
                  </label>
                  <label>
                    {t.phone}
                    <Input value={phone} onChange={(event) => setPhone(event.target.value)} />
                  </label>
                  <Button variant="brand" type="submit" disabled={claimMutation.isPending}>
                    {t.linkStudent}
                    <ArrowRight />
                  </Button>
                </form>
              ) : (
                <p className="bb-auth-note">{t.noAccount}</p>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  ) : null;
}
