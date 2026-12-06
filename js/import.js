hydrateIcons();

const textarea = document.getElementById('text10');
const hint = document.getElementById('hint');
const importBtn = document.getElementById('import');
const defaultHint = hint.textContent;
let tab = null;

document.addEventListener('DOMContentLoaded', async () => {
    tab = await getCurrentTab();
    const summary = document.getElementById('summary');
    if (!tab || !isWebUrl(tab.url)) {
        summary.textContent = t('unsupportedPage');
        importBtn.disabled = true;
        setHint(t('importCantWrite'), true);
        return;
    }
    summary.textContent = t('importTo', new URL(tab.url).hostname);
    importBtn.disabled = false;
    textarea.focus();
});

function setHint(text, isError = false) {
    hint.textContent = text;
    hint.classList.toggle('error', isError);
}

// Validates while typing
textarea.addEventListener('input', () => {
    if (!textarea.value.trim()) return setHint(defaultHint);
    try {
        const n = parseCookies(textarea.value).length;
        setHint(n === 1 ? t('importReadyOne') : t('importReadyMany', n));
    } catch (e) {
        setHint(e.message, true);
    }
});

function parseCookies(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error(t('errInvalidJson'));
    }
    if (!Array.isArray(data)) data = [data];
    if (data.length === 0) throw new Error(t('errEmptyJson'));
    data.forEach((c, i) => {
        if (!c || typeof c !== 'object' || typeof c.name !== 'string') {
            throw new Error(t('errNotCookie', i + 1));
        }
    });
    return data;
}

// Imports the cookies written in the textarea
importBtn.addEventListener('click', async () => {
    let cookies;
    try {
        cookies = parseCookies(textarea.value);
    } catch (e) {
        setHint(e.message, true);
        toast(e.message, 'error');
        return;
    }

    importBtn.disabled = true;
    const results = await Promise.allSettled(cookies.map(c => {
        // storeId belongs to the browser profile it was exported from
        const { storeId, ...cookie } = c;
        return setCookie(toSetDetails(cookie, tab.url));
    }));
    importBtn.disabled = false;

    const ok = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.length - ok;
    if (failed === 0) {
        const done = ok === 1 ? t('importedOne') : t('importedMany', ok);
        toast(done, 'success');
        setHint(done);
    } else {
        const firstError = results.find(r => r.status === 'rejected')?.reason?.message ?? '';
        toast(t('importPartial', ok, failed), 'error', 3500);
        setHint((failed === 1 ? t('importFailedOne', failed, firstError) : t('importFailedMany', failed, firstError)).trim(), true);
    }
});

// Load a .json file by dropping it on the textarea
// (a file picker would close the extension popup, so drag & drop is used instead)

// A file dropped outside the textarea would replace the popup with the file itself
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => e.preventDefault());

textarea.addEventListener('dragover', e => { e.preventDefault(); textarea.classList.add('drag'); });
textarea.addEventListener('dragleave', () => textarea.classList.remove('drag'));
textarea.addEventListener('drop', e => {
    e.preventDefault();
    textarea.classList.remove('drag');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
});

async function loadFile(file) {
    textarea.value = await file.text();
    textarea.dispatchEvent(new Event('input'));
}
