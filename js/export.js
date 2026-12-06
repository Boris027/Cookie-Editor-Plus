hydrateIcons();

const textarea = document.getElementById('text10');
const copyBtn = document.getElementById('export');
const downloadBtn = document.getElementById('download');
let host = 'cookies';

// Fills the textarea with the cookies of the page in JSON format
document.addEventListener('DOMContentLoaded', async () => {
    const tab = await getCurrentTab();
    const summary = document.getElementById('summary');

    if (!tab || !isWebUrl(tab.url)) {
        textarea.placeholder = t('exportCantRead');
        summary.textContent = t('unsupportedPage');
        copyBtn.disabled = downloadBtn.disabled = true;
        return;
    }

    host = new URL(tab.url).hostname;
    const cookies = sortByName(await getCookies(tab.url));
    summary.textContent = `${cookieCount(cookies.length)} · ${host}`;
    summary.title = host;

    if (cookies.length === 0) {
        copyBtn.disabled = downloadBtn.disabled = true;
        return;
    }
    textarea.value = JSON.stringify(cookies, null, 2);
});

// Copies the cookies to the clipboard
copyBtn.addEventListener('click', () => copyText(textarea.value));

// Downloads the cookies as a .json file
downloadBtn.addEventListener('click', () => {
    const blob = new Blob([textarea.value], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cookies-${host}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
