// A Clerk *development* instance remembers this device only through a cookie
// written by JavaScript, which an iPhone home-screen app does not reliably keep
// after being closed. Mirror it into localStorage and put it back before Clerk loads.
// ponytail: workaround for pk_test_ only; delete once on a pk_live_ key with an own domain.
const KEY = 'laali-clerk-cookies';
const mine = () => document.cookie.split('; ').filter((c) => /^(__clerk_db_jwt|__client_uat)/.test(c));

export function keepClerkSession() {
  if (!mine().some((c) => c.startsWith('__clerk_db_jwt'))) {
    for (const c of (localStorage.getItem(KEY) ?? '').split('; ').filter(Boolean)) {
      document.cookie = `${c}; path=/; max-age=31536000; Secure; SameSite=Lax`;
    }
  }
  const save = () => {
    const now = mine();
    if (now.some((c) => c.startsWith('__clerk_db_jwt'))) localStorage.setItem(KEY, now.join('; '));
  };
  setInterval(save, 2000); // iOS can kill the app without any "closing" event
  document.addEventListener('visibilitychange', save);
}
