# PRD: piiCloak (working name)

One line: a browser-only tool that redacts personal and business information from your text and documents before you paste them into any AI, then restores the original values in the AI's answer afterward. Nothing you load ever leaves your device.

Status: proof of concept, v0
Origin: built by Pierre and Bob from a July 2026 scan of a dozen prior open-source projects
License: MIT

## Problem

People who are new to AI tools want to use their own documents (business plans, financial statements, contracts) with services like Perplexity, NotebookLM, ChatGPT, and Claude. Many will not, because those files contain names, account numbers, and other private details they do not want to hand to a company they do not fully trust. Enterprises have data-loss tools and redaction gateways for this. Regular consumers have not had a simple one that works across every AI service.

## Goals (v0)

- Redact structured data (emails, phones, SSNs, card numbers, EINs, IPs, account-like numbers) and user-named terms (a person's name, a company name) from pasted text and uploaded .txt and .docx files.
- Replace each unique value with a stable, readable placeholder so the AI's output still reads sensibly.
- Restore the original values by pasting the AI's response back in.
- Run entirely in the browser. No server, no account, no network call that moves the user's content. Provable by disconnecting from the internet and watching it still work.
- Work with any AI, because it operates on text before the AI, not as an integration inside one.

## Non-goals (v0)

- Perfect recall. The tool assists a human review. It does not silently promise to catch everything.
- Re-creating formatted PDFs or Word files. v0 outputs redacted text.
- Enterprise features: SSO, audit logs, policy management.
- Being a proxy or a browser extension. v0 is one static page.

## Target user and threat model

New-to-AI consumers and small-business owners. The thing they are protecting against is the AI provider itself seeing their raw data. So the redaction has to happen before and outside any AI, on the user's own machine, and the raw document must never be transmitted anywhere. That one constraint rules out any hosted design and is the whole reason the tool can be trusted.

## Patterns taken from prior art

The scan found more than a dozen open-source projects doing some version of this, none dominant, most abandoned at single-digit stars. The tech is commodity. This design keeps the parts that work and drops the rest.

1. Regex-first structured detection (DataFog). Fast, high-precision catches for the identifiers that matter most.
2. User-supplied term list (Microsoft Presidio deny-list, plus the "steering file" idea). The user pastes their own names and terms to force a match. Zero false negatives on the things they care about most.
3. Reversible, consistent placeholders (Septum, DocCloak, ContextSafe). The same value maps to the same placeholder every time, and the map restores the AI's reply.
4. Strictly local, zero retention (ContextSafe, airlock). No content leaves the device.
5. Provider-agnostic paste-back restore (DocCloak). Works with any AI because it acts on text.

No prior project combined all five for a non-technical user. That is the gap.

## Core flows

Redact: load text or a file, the tool detects candidates and applies the user's term list, the user reviews the list and toggles or adds items, then applies. Output is redacted text to copy or download. The value-to-placeholder map is held locally.

Restore: the user runs the redacted text through their AI, pastes the AI's response into the restore box, and the tool swaps placeholders back to originals.

These map directly to the two scenarios that started this: a business plan into Perplexity for research (needs restore so the results are readable), and financial statements into NotebookLM for a summary (one-way, no restore needed).

## Functional requirements

- Input: a paste box, plus upload of .txt and .docx with client-side text extraction. PDF is the first task after v0.
- Structured detection by pattern: email, US phone, SSN, credit card (checked with Luhn), EIN, IPv4, IBAN, and long digit runs flagged as possible account numbers.
- Term-list detection: user-entered list, whole-word, case-insensitive.
- Name detection, best effort: light in-browser NLP flags likely people, organizations, and places at lower confidence for the user to confirm.
- Placeholders in the form [[TYPE_N]], stable per unique value, for example [[ORG_1]] or [[EMAIL_2]].
- A vault view: the value-to-placeholder map, exportable and importable as a local JSON file so a session can resume. Encrypting that export is a documented next step.
- A review step: nothing is applied until the user confirms. Detected items are grouped by type with on and off toggles and an input to add a missed term.
- Everything client-side, with libraries bundled locally so the page works offline after first load.

## Architecture

One static page (HTML, CSS, vanilla JavaScript). Libraries vendored in /vendor. Published on GitHub Pages. No backend, no build server, no analytics. MIT licensed.

## Success criteria (v0)

- Paste a paragraph with an email, a phone number, and a company name that is on the term list. All three become stable placeholders, and restore returns the exact original text.
- Load a .docx and redact it.
- Disconnect from the network. The full redact and restore loop still works.
- A non-technical person completes a redact-then-restore cycle using only the on-page text.

## Risks

- Name recall is imperfect. The review step and the user term list cover the gap, and the UI says so plainly so no false confidence is sold.
- Client-side document parsing varies by file. v0 is scoped to common .txt and .docx.
- The category is crowded. This competes on trust, simplicity, and being provider-agnostic, not on detection novelty.

## Publishing

Public GitHub repo under the ifeatu account, transferable to the friend later. GitHub Pages live demo. MIT license.
