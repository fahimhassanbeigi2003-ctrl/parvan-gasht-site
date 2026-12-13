# Parvan Gasht Caspian — company-wide CRM / operations system
## Scope
- parvangashtcaspian.ir: public Mashhad tour site plus authenticated company-wide CRM and operational source of truth.
- parvangasht.ir: existing separate ticket sales website. Link now; integration only once API access, identifiers, payment and reconciliation contracts are verified. No implied automatic synchronization.
- Walk-in and online requests are distinct intake channels for a shared case lifecycle. Capture acquisition source separately from intake channel.
## Target modules
1. Counter: create customer/case; domestic tours (including Mashhad), international tours, visas, rail/air/bus tickets, other services; support multiple service lines and passengers per case.
2. Online: review intake, check capacity/rates, convert to case once customer information and consent are collected securely. Link existing inquiry identifier; prevent duplicate conversion.
3. Customers: private customer and traveler records, scoped access, service history, search and duplicate handling. Store identity data only when needed; avoid public repository or logs.
4. Contracts: approved service-specific terms, case-linked versioned PDF/print, explicit acceptance and audit. Do not copy demo terms to production.
5. Hotel voucher: rooms, occupancy, check-in/out, meals per guest, first/last lunch, service type, hotel address and confirmation. Draft -> supplier confirmation -> authorized issue; retain revision trail.
6. Finance: customer invoice and individual receipts/refunds, receivable, actual supplier costs (outbound, return, hotel, other), supplier payable, cash/bank accounts, office overhead and separate owner transactions. Financial records have unique references, actor, date, correction/reversal history; no duplicate imported or gateway transactions. Gross case profit = net contracted revenue minus direct costs; cash surplus = net receipts minus direct costs paid; company operating result additionally deducts office overhead. Never mix demos or unreviewed archive rows.
7. Reports: period, branch/employee, channel, hotel, service category, conversion, revenue, cash, outstanding, gross profit, overhead and operating result. Separate confirmed sales from inquiry volume.
8. Staff roles: owner all, manager operational oversight, sales/counter case workflows, accountant finance, site manager content and acquisition reports; passenger only own verified records. Enforce server-side authorization; no shared passwords for staff.
## Delivery order
Navigation and role checks; secure shared customer/case registry and counter workflow; transactional finance; contract and confirmed voucher linkage; private migration with reconciliation; reporting; payment and messaging integration; ticket system reconciliation. Prior to live PII/financial operation: rotate exposed credentials, verify backup restore on isolated DB, test server access boundaries, audit and session expiry, verify payment provider callback and idempotency.
## Current boundary
Online inquiry review, manual inquiry cost sheets, demand statistics, demo finance, staff accounts, content, encrypted owner archive and printable voucher draft are existing modules, with archive/voucher deployment pending verification. Counter, full customer registry, real contracts, real cash ledger and external sync are explicitly marked under development. Do not enable live payment or represent drafts as supplier confirmations.
