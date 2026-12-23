# Parvan launch checklist

- [ ] Obtain deployed Node.js backend and verify source revision.
- [ ] Download database and source backups off Liara; test restore before migration.
- [ ] Preserve current branding; recover prior UI, board and reservation requirements before redesign.
- [ ] Reconcile conflicting rate sheets against approved prices; use server-side quotes.
- [ ] Implement authenticated reservation storage, CRM and staff roles.
- [ ] Accounting: retain original Excel imports privately; record import hash, source row and stable transaction identity; preview and reconcile totals before committing; prevent duplicate imports; preserve prior years and monthly reports; audit corrections rather than overwrite history.
- [ ] Payment: retain NextPay until alternative approved; use provider adapter, server-calculated amount, unique order and payment identifiers, server verification, idempotent callbacks, reconciliation and sandbox tests. Never collect card details or embed merchant secrets in HTML.
- [ ] Verify hotel image rights and populate missing assets.
- [ ] Browser/mobile tests and CI pass; verify production deployment and rollback plan before merging.
- [ ] Rotate exposed credentials in coordinated maintenance; no secrets in repository.
- [ ] Select hosting only after resource and restore requirements are verified.
