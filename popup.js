hydrateIcons();

const clearBtn = document.getElementById('clear');
const switchBtn = document.getElementById('switchbutton');
let tab = null;

// Sets the advanced switch as soon as the extension opens
switchBtn.checked = isAdvancedMode();

switchBtn.addEventListener('change', () => {
    localStorage.setItem('ButtonvalueAdvanced', String(switchBtn.checked));
});

document.addEventListener('DOMContentLoaded', async () => {
    tab = await getCurrentTab();
    renderSite();
});

async function renderSite() {
    const host = document.getElementById('site-host');
    const count = document.getElementById('site-count');

    if (!tab || !isWebUrl(tab.url)) {
        host.textContent = t('unsupportedPage');
        count.textContent = t('unavailableHere');
        clearBtn.disabled = true;
        return;
    }

    host.textContent = new URL(tab.url).hostname;
    host.title = tab.url;

    if (tab.favIconUrl && /^https?:/.test(tab.favIconUrl)) {
        const img = document.getElementById('site-icon');
        img.src = tab.favIconUrl;
        img.onload = () => {
            img.hidden = false;
            document.getElementById('site-icon-fallback').hidden = true;
        };
    }

    const cookies = await getCookies(tab.url);
    count.textContent = cookieCount(cookies.length);
    clearBtn.disabled = cookies.length === 0;
}

// ---------- Clear cookies ----------

const modal = document.getElementById('confirm-modal');
const confirmOk = document.getElementById('confirm-ok');
const confirmCancel = document.getElementById('confirm-cancel');

// Asks for confirmation before deleting every cookie of the page
clearBtn.addEventListener('click', async () => {
    const cookies = await getCookies(tab.url);
    if (cookies.length === 0) {
        toast(t('noCookiesToDelete'));
        return renderSite();
    }

    // The site name goes in bold, so the sentence is split where it appears
    const MARK = '\u0001';
    const sentence = cookies.length === 1 ? t('confirmTextOne', MARK) : t('confirmTextMany', MARK, cookies.length);
    const [before, after = ''] = sentence.split(MARK);
    const host = document.createElement('strong');
    host.textContent = new URL(tab.url).hostname;
    document.getElementById('confirm-text').replaceChildren(before, host, after);

    modal.hidden = false;
    confirmCancel.focus(); // the safe option is the default
});

function closeModal() {
    modal.hidden = true;
    clearBtn.focus();
}

confirmCancel.addEventListener('click', closeModal);

// Clicking outside the dialog or pressing Escape cancels
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
    } else if (e.key === 'Tab') {
        // keep the focus inside the dialog
        e.preventDefault();
        (document.activeElement === confirmCancel ? confirmOk : confirmCancel).focus();
    }
});

confirmOk.addEventListener('click', async () => {
    modal.hidden = true;
    clearBtn.disabled = true;

    // Read again: cookies may have changed while the dialog was open
    const cookies = await getCookies(tab.url);
    const results = await Promise.allSettled(cookies.map(c => removeCookie(c, tab.url)));
    const removed = results.filter(r => r.status === 'fulfilled').length;

    toast(t('removedOf', removed, cookies.length), removed === cookies.length ? 'success' : 'error');
    renderSite();
});
