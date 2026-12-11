# Set up "Fill with AI"

"Fill with AI" reads the boxes on a form and fills them in from your saved
details. It uses your ChatGPT plan. You set it up once. PDF Helper works fine
without it; the button just won't show.

It takes about 10 minutes.

## 1. Turn on Linux

1. Open **Settings** on the Chromebook.
2. Click **About ChromeOS**, then **Developers**. (On older Chromebooks it is
   **Advanced** → **Developers**.)
3. Next to **Linux development environment**, click **Turn on**.
4. Click **Next**, keep the normal size, and click **Install**.
5. Wait. When it is done, a black **Terminal** window opens.

## 2. Copy the helper onto the Chromebook

Put the `helper` folder from PDF Helper into **Linux files** in the Files app.
(Whoever set up PDF Helper for you can send it to you.)

## 3. Paste one command

In the Terminal window, paste this and press **Enter**. Don't change
anything in it:

<!-- PDF Helper's web address. Only the start of the address (no folder
     after it). If PDF Helper ever moves, change it here and in the
     "For the person setting it up" notes below. -->
```
bash ~/helper/install.sh https://sambrody62.github.io
```

If it says **Ask the person who set this up for the PDF Helper web address**,
the line didn't paste in full. Copy it again and paste it again.

It may ask for things to install. Type `Y` and press **Enter**.

## 4. Sign in

A ChatGPT sign-in page opens. Sign in with your ChatGPT account and click
**Allow**. Then go back to the Terminal.

If no page opens, the Terminal shows a short code and a web address. Open the
address in Chrome and type the code.

When the Terminal says **All done**, you can close it.

## 5. Try it

1. Open PDF Helper and open a form.
2. Click **My details** and fill in your name, address and so on. Click **Save**.
3. Click **Fill with AI**. Wait about a minute.
4. Look at the answers. Untick any you don't want, or change them.
5. Click **Put these in**.

Always check the answers before you save or send the form.

## If "Fill with AI" is missing

- Open the **Terminal** app once, then wait 30 seconds. The helper starts when
  Linux starts.
- Still missing? Open **Settings** → **Developers** → **Linux development
  environment** → **Port forwarding**. Add port `4317`, name it `PDF helper`,
  and turn it on.
- Still missing? In the Terminal, paste this and press **Enter**, then send the
  words it shows to whoever set this up:

  ```
  systemctl --user status pdf-helper
  ```

## For the person setting it up

- The helper lives in `~/.local/share/pdf-helper` and runs as the user service
  `pdf-helper`. It only listens on `127.0.0.1:4317`.
- It only answers web pages from `http://localhost:5173` and the address given
  to `install.sh` (today `https://sambrody62.github.io`, only the start of the
  address). `install.sh` stops if the address is missing or still the example,
  and its last check asks the helper the same way the app does. To change that
  later, edit `PDF_HELPER_ORIGINS` (a comma
  list) in `~/.config/systemd/user/pdf-helper.service`, then run
  `systemctl --user daemon-reload && systemctl --user restart pdf-helper`.
- The model is set by `PDF_HELPER_MODEL` (default `gpt-6.2-sol`). With a
  ChatGPT login, codex needs a model name it supports; see the `slug` values in
  `~/.codex/models_cache.json`.
- Each fill runs `codex exec` in an empty temp folder that also stands in for
  the home folder, with a read-only sandbox, the user's codex config ignored,
  and every tool turned off (shell, web search, plugins and so on). The form
  text comes from whoever sent the PDF, so codex must only answer, never read
  files. The sign-in is read from `~/.codex` (or `PDF_HELPER_CODEX_HOME`).
- It gives up after 2 minutes (`PDF_HELPER_TIMEOUT_MS`), and stops codex as
  soon as she closes the "Fill with AI" window.
- Run the helper's tests with `cd helper && npm test`.
