const previewHostPattern =
  /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/;
const devProjectHostPattern =
  /^project--[^.]+-dev\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/;

function isLovablePreview(hostname: string) {
  const host = hostname.toLowerCase();
  return (
    previewHostPattern.test(host) ||
    devProjectHostPattern.test(host) ||
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev")
  );
}

export async function registerBreakBiteServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  const registrations = await navigator.serviceWorker.getRegistrations();
  const matching = registrations.filter((registration) =>
    [registration.active, registration.waiting, registration.installing].some((worker) => {
      if (!worker) return false;
      const script = new URL(worker.scriptURL);
      return script.origin === window.location.origin && script.pathname === "/sw.js";
    }),
  );
  const refused =
    !import.meta.env.PROD ||
    window.top !== window.self ||
    isLovablePreview(window.location.hostname) ||
    new URLSearchParams(window.location.search).get("sw") === "off";

  if (refused) {
    await Promise.all(matching.map((registration) => registration.unregister()));
    return;
  }

  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
}
