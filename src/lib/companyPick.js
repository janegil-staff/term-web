// src/lib/companyPick.js
// Which company a superadmin works in. The choice is remembered in this browser, so picking
// another company on one page keeps it on every page until they pick again.
// Order: ?company= in the URL → last choice → their own company → first active → any.

const key = (user) => `term_company:${user?.id ?? "me"}`;

export function rememberedCompanyId(user) {
  try {
    return localStorage.getItem(key(user)) || "";
  } catch {
    return "";
  }
}

export function rememberCompany(user, id) {
  try {
    if (id) localStorage.setItem(key(user), id);
  } catch {
    // private mode or storage blocked: the pick just won't carry over
  }
}

export function defaultCompanyId(companies, user) {
  const has = (id) => id && companies.some((c) => c.id === id);
  const last = rememberedCompanyId(user);
  if (has(last)) return last;
  if (has(user?.company?.id)) return user.company.id;
  return companies.find((c) => c.active)?.id || companies[0]?.id || "";
}
