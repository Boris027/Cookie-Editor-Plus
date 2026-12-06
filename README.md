<p align="center">
  <img src="logo.png" alt="Cookie-Editor+ logo" width="110">
</p>

<h1 align="center">Cookie-Editor<span>+</span></h1>

<p align="center">
  A small browser extension to <b>view, edit, add, delete, import and export</b> the cookies of the website you are on.
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-2.0-D2B48C">
  <img alt="manifest" src="https://img.shields.io/badge/manifest-v3-f6c33b">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-5cbf76">
</p>

---

## Features

| | |
|---|---|
| **GET** | Lists every cookie of the current page in an expandable list. Search by name or value, edit, copy the value, save or delete. |
| **Add cookie** | The gold **+** opens a *New cookie* section. After saving, the cookie appears in the list in alphabetical order. |
| **Export** | Shows the cookies as formatted JSON. Copy it to the clipboard or download it as a `.json` file. |
| **Import** | Paste JSON (or drop a `.json` file on the box). The JSON is checked while you type and you are told how many cookies were imported. |
| **Clear cookies** | Deletes every cookie of the page, after asking for confirmation. |
| **Advanced settings** | Also edit *domain, path, expiration date, SameSite* and the *Host Only / Session / Secure / Http Only* flags. |

Cookie-Editor+ works in **your language**: it follows the language of your browser.
Included: English, Español, Français, Deutsch and Português. Any other language falls back to English.

## Install

The extension is not on a store yet, so it is installed "unpacked". It works in Chromium-based browsers (Chrome, Edge, Brave, Opera, Vivaldi…).

1. Download `Cookie-Editor-Plus-v2.0.zip` from the [latest release](../../releases/latest) and unzip it.
   *(Or clone this repository.)*
2. Open `chrome://extensions` (`edge://extensions` in Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Pin the extension from the puzzle icon so it is always one click away.

## How to use it

1. Open the website whose cookies you want to manage.
2. Click the Cookie-Editor+ icon.
3. Pick **GET**, **Export**, **Import** or **Clear cookies**.

> Cookies can only be read on normal `http://` and `https://` pages. On pages such as `chrome://extensions` or the new tab page, the extension tells you it is not available.

### Moving cookies between sites or browsers

1. On the original page: **Export** → **Copy** (or **Download**).
2. On the other page or browser: **Import** → paste (or drop the file) → **Import**.

The JSON is an array of cookies in the same format as the browser's own cookies API:

```json
[
  {
    "name": "session",
    "value": "abc123",
    "domain": "example.com",
    "path": "/",
    "secure": true,
    "httpOnly": true,
    "sameSite": "lax",
    "hostOnly": true,
    "session": false,
    "expirationDate": 1893456000
  }
]
```

Only `name` is required. A single cookie object (without the `[ ]`) also works.

## Permissions

| Permission | Why it is needed |
|---|---|
| `cookies` | Read, create, change and delete cookies. |
| `tabs` | Know which page (URL) is open, so the extension works on that site's cookies. |
| `http://*/*`, `https://*/*` | Required by the browser to access the cookies of any website. |

Everything happens locally in your browser. Cookie-Editor+ does not collect, store or send any data. Its only saved setting is the *Advanced settings* switch.

## Project structure

```
manifest.json        Extension manifest (Manifest V3)
popup.html / .js     Main screen
pages/               GET, Export and Import screens
js/common.js         Shared code: cookie helpers, dates, toasts, icons, translations
js/get.js            GET screen logic
js/export.js         Export screen logic
js/import.js         Import screen logic
css/theme.css        Shared look (colors, buttons, forms, dialog)
_locales/            Translations (one folder per language)
```

## Adding a language

Texts live in `_locales/<language>/messages.json`.

1. Copy `_locales/en` to `_locales/<code>` (for example `it` or `pt_BR`).
2. Translate the `"message"` values. Keep the keys and any `$ARG1$`-style placeholders as they are.
3. Reload the extension. It is used automatically when the browser is set to that language.

## What's new in 2.0

- Redesigned interface that keeps the original look: dark charcoal background, tan title and the cookie logo.
- Search, cookie counter, value preview and copy button on the GET screen.
- Add-cookie section, confirmation dialog for *Clear cookies*, download and drag-and-drop for Export / Import.
- Multi-language support (EN, ES, FR, DE, PT).
- Many fixes: editing and deleting cookies on parent domains and other paths, safer renames, SameSite handling, import validation and clearer error messages.
- No more Bootstrap dependency; the shared code was moved out of the duplicated scripts.

## License

[MIT](LICENSE)
