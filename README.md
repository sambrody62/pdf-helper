# PDF Helper

Fill in, sign, rearrange, save and email PDFs. Built for a Chromebook, works in any recent Chrome.

**Use it:** https://sambrody62.github.io/pdf-helper/ — open it in Chrome, then click the install icon in the address bar. After that it opens like any other app and works offline.

Your PDFs and signatures stay on your computer. Nothing is uploaded, except when you email a PDF (through your own Gmail) or use AI fill (through a helper that runs on your own Chromebook).

## What it does

- Fill in form boxes, or type text and checkmarks anywhere
- Sign by drawing, or by taking a photo of your signature on white paper
- Turn, move and delete pages
- Check the finished document, then save as PDF, pictures (PNG/JPG) or Word
- Email it from your Gmail
- Optional: fill forms with AI using your ChatGPT plan

## Setup guides

- Email: [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md)
- AI fill: [docs/AI_SETUP.md](docs/AI_SETUP.md)

## For developers

React + TypeScript + Vite, pdf.js to show pages, pdf-lib to write them. See [SPEC.md](SPEC.md).

```sh
npm install
npm run dev          # http://localhost:5173
npx vitest run       # app tests
cd helper && npm test  # AI helper tests
```

Every push to `main` runs the tests and publishes to GitHub Pages.
