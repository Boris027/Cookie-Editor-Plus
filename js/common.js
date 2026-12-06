// Shared helpers used by every page of Cookie-Editor+.

// ---------- Language ----------
// The texts live in _locales/<language>/messages.json. The browser picks the
// language that matches its own; English is used when there is no translation.

// t('key', a, b) -> translated text, with a and b replacing {1} and {2}
function t(key, ...subs) {
    return chrome.i18n.getMessage(key, subs.map(String)) || key;
}

// "1 cookie" / "5 cookies"
function cookieCount(n) {
    return n === 1 ? t('cookieCountOne') : t('cookieCountMany', n);
}

// Translates every element marked in the html:
//   data-i18n="key"              -> its text
//   data-i18n-title="key"        -> its tooltip
//   data-i18n-placeholder="key"  -> its placeholder
function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}

document.documentElement.lang = chrome.i18n.getUILanguage();

const SAME_SITE_VALUES = ['unspecified', 'no_restriction', 'lax', 'strict'];

// Gets the tab you are currently on
async function getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
}

// Only http(s) pages can have cookies read or written
function isWebUrl(url) {
    return !!url && /^https?:\/\//.test(url);
}

// Gets every cookie the given url can see
async function getCookies(url) {
    if (!isWebUrl(url)) return [];
    return chrome.cookies.getAll({ url });
}

// Identity of a cookie in the browser: two cookies with the same key are the same cookie
function cookieKey(c) {
    const domain = (c.domain || '').replace(/^\./, '').toLowerCase();
    return `${c.name}|${domain}|${c.path || '/'}|${c.storeId || ''}|${!!c.hostOnly}`;
}

// Accepts the values used by Chrome ("no_restriction") and by other tools ("None", "Lax"...)
function normalizeSameSite(value) {
    const v = String(value ?? '').toLowerCase();
    if (v === 'none') return 'no_restriction';
    return SAME_SITE_VALUES.includes(v) ? v : undefined;
}

function normalizePath(path) {
    path = String(path ?? '').trim();
    return path.startsWith('/') ? path : '/' + path;
}

function sortByName(cookies) {
    return cookies.sort((a, b) => a.name.localeCompare(b.name));
}

// Builds a url that exactly matches a cookie (needed to remove or overwrite it,
// e.g. cookies set on a parent domain or a different path than the open tab)
function cookieUrl(c, fallbackUrl) {
    const host = c.domain ? c.domain.replace(/^\./, '') : new URL(fallbackUrl).hostname;
    const scheme = c.secure ? 'https' : 'http';
    return `${scheme}://${host}${c.path || '/'}`;
}

// Converts a cookie object (as returned by chrome.cookies / exported JSON)
// into the details chrome.cookies.set expects
function toSetDetails(c, fallbackUrl) {
    const details = {
        name: String(c.name ?? ''),
        value: String(c.value ?? ''),
        path: normalizePath(c.path),
        secure: !!c.secure,
        httpOnly: !!c.httpOnly,
    };
    const sameSite = normalizeSameSite(c.sameSite);
    if (sameSite) details.sameSite = sameSite;
    if (sameSite === 'no_restriction') details.secure = true; // required by browsers
    if (c.storeId) details.storeId = c.storeId;
    // Imported JSON may carry the date as a string; null/'' must not become 0 (= 1970, instantly expired)
    const expires = c.expirationDate === null || c.expirationDate === '' ? NaN : Number(c.expirationDate);
    if (!c.session && Number.isFinite(expires)) details.expirationDate = expires;
    if (!c.hostOnly && c.domain) details.domain = c.domain;
    details.url = cookieUrl({ ...c, secure: details.secure, path: details.path }, fallbackUrl);
    return details;
}

async function setCookie(details) {
    const result = await chrome.cookies.set(details);
    if (!result) {
        throw new Error(chrome.runtime.lastError?.message || t('errBrowserRejected'));
    }
    return result;
}

async function removeCookie(c, fallbackUrl) {
    const details = { url: cookieUrl(c, fallbackUrl), name: c.name };
    if (c.storeId) details.storeId = c.storeId;
    const result = await chrome.cookies.remove(details);
    if (!result) throw new Error(chrome.runtime.lastError?.message || t('errRemoveFailed', c.name));
    return result;
}

// ---------- Dates ----------

const pad = n => String(n).padStart(2, '0');

// unix seconds -> value for <input type="datetime-local">
function toLocalInput(seconds) {
    const d = new Date(seconds * 1000);
    if (isNaN(d)) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// <input type="datetime-local"> value -> unix seconds (NaN if empty/invalid)
function fromLocalInput(value) {
    if (!value) return NaN;
    return new Date(value).getTime() / 1000;
}

// ---------- Settings ----------

function isAdvancedMode() {
    return localStorage.getItem('ButtonvalueAdvanced') === 'true';
}

// ---------- UI ----------

function toast(message, type = 'info', ms = 2200) {
    let host = document.getElementById('toast-host');
    if (!host) {
        host = document.createElement('div');
        host.id = 'toast-host';
        host.setAttribute('role', 'status');
        host.setAttribute('aria-live', 'polite');
        document.body.appendChild(host);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 200);
    }, ms);
}

// Copies to the clipboard and tells the user whether it worked
async function copyText(text, successMessage = t('copied')) {
    try {
        await navigator.clipboard.writeText(text);
        toast(successMessage, 'success');
    } catch {
        toast(t('clipboardError'), 'error');
    }
}

// Small inline icon set (stroke icons, inherit currentColor)
const ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    eraser: '<path d="M20 20H7L3 16a2 2 0 0 1 0-2.8L13.2 3a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L12 20"/><path d="M6 11l7 7"/>',
    cookie: '<path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><path d="M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
};

function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

// Replaces every <i data-icon="name"></i> placeholder in the page with its svg
function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach(el => {
        el.outerHTML = icon(el.dataset.icon);
    });
}

applyI18n();
