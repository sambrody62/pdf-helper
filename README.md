# PDF Helper

Fill in, sign, rearrange, save and email PDFs. Built for a Chromebook, works in any recent Chrome.

**Use it:** https://sambrody62.github.io/pdf-helper/ — open it in Chrome, then click the install icon in the address bar. After that it opens like any other app and works offline.

Your PDFs and signatures stay on your computer. Nothing is uploaded, except when you email a PDF (through your own Gmail) or use AI fill. AI fill sends the form's boxes and your details to our AI service, but never your private numbers (Social Security or driver's license).

## What it does

- Fill in form boxes, or type text and checkmarks anywhere
- Sign by drawing, or by taking a photo of your signature on white paper
- Turn, move and delete pages
- Check the finished document, then save as PDF, pictures (PNG/JPG) or Word
- Email it from your Gmail
- Fill forms with AI: it asks about anything it's missing and can look up public facts, like a court's address

## Setup guides

- Email: [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md)
- AI fill: needs an access code (ask the owner). The app finds the AI service from `VITE_AI_SERVICE_URL` at build time.

## For developers

React + TypeScript + Vite, pdf.js to show pages, pdf-lib to write them. See [SPEC.md](SPEC.md).

```sh
npm install
npm run dev          # http://localhost:5173
npx vitest run       # app tests
```

Every push to `main` runs the tests and publishes to GitHub Pages.
