# piiCloak

Redact personal and business information from your text and documents before you paste them into any AI (Perplexity, NotebookLM, ChatGPT, Claude, and others), then restore the original values in the AI's answer afterward.

Everything runs in your browser. Nothing you load is ever sent anywhere. Turn off your internet after the page loads and it still works.

## Why

People new to AI tools often will not upload their own files, because those files hold names, account numbers, and other private details, and they do not want to hand that to a company they do not fully trust. Enterprises have tools for this. Regular users have not had a simple one that works across every AI service. This is that, kept deliberately small and local.

## How it works

1. Paste text, or load a .txt or .docx file.
2. Add your own names and terms to the list (your name, your company) so they are always caught.
3. Review what was found. Toggle anything off, add anything missed.
4. Apply. Copy or download the redacted version and use it with any AI.
5. When the AI replies, paste its response into Restore to put the real values back.

Each value becomes a stable placeholder like [[ORG_1]] or [[EMAIL_2]], so the AI's output still reads sensibly and the restore is exact.

## What it catches

- Structured data by pattern: emails, phone numbers, SSNs, card numbers (Luhn-checked), EINs, IP addresses, IBANs, and long account-like number runs.
- Anything on your term list, exactly.
- Best-effort guesses at people, organizations, and places, for you to confirm. This part is not perfect, which is why you review before applying.

## What it does not do yet

- PDF support: not in v0. It is the first thing on the Next list. For now, copy the text out of your PDF and paste it into the box.
- It does not promise to catch every name on its own. Use the term list and the review step.
- It does not re-create formatted PDFs or Word files. v0 gives you redacted text.

## Privacy

No server. No account. No analytics. No network call moves your content. Libraries are bundled locally. Your term list and mapping stay in your browser and in files you choose to export.

## Run it

Live demo: https://ifeatu.github.io/piiCloak/

Or clone and open index.html in a browser. No build step.

## Status

Early proof of concept. Built from a review of a dozen prior open-source projects, keeping the parts that work: fast pattern matching, a user-supplied term list, reversible and consistent placeholders, and a strictly local design. MIT licensed. Contributions welcome.
