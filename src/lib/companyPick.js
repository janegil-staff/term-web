// src/lib/companyPick.js
// Which company a superadmin sees when the URL has no ?company=: their own company first,
// then the first active one, then any.
export function defaultCompanyId(companies, user) {
  const own = user?.company?.id && companies.find((c) => c.id === user.company.id);
  return own?.id || companies.find((c) => c.active)?.id || companies[0]?.id || "";
}
