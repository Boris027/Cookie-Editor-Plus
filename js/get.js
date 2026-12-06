hydrateIcons();

const template = document.getElementById('cookie-template');
hydrateIcons(template.content);
applyI18n(template.content);

const container = document.getElementById('container');
const toolbar = document.getElementById('toolbar');
const searchInput = document.getElementById('search');
const countPill = document.getElementById('count');
const plusBtn = document.getElementById('plus');
const backBtn = document.getElementById('buttonarrow');
const addView = document.getElementById('add-view');

// Checks if the extension is in advanced mode
const advanced = isAdvancedMode();
let tab = null;
let tabHost = '';
let addCard = null; // the form shown in the "New cookie" section, when open

const keyOf = cookieKey;

document.addEventListener('DOMContentLoaded', async () => {
    tab = await getCurrentTab();

    if (!tab || !isWebUrl(tab.url)) {
        plusBtn.remove();
        showEmpty(t('cantDisplay'), t('cantDisplayHint'));
        return;
    }

    tabHost = new URL(tab.url).hostname;
    toolbar.hidden = false;

    const cookies = sortByName(await getCookies(tab.url));
    cookies.forEach(c => container.appendChild(createCard(c)));
    refreshState();
});

// ---------- Rendering ----------

function showEmpty(title, subtitle = '') {
    removeEmpty();
    const div = document.createElement('div');
    div.className = 'empty nocookies';
    div.id = 'nocookies';
    div.innerHTML = icon('cookie');
    const strong = document.createElement('strong');
    strong.textContent = title;
    const small = document.createElement('span');
    small.textContent = subtitle;
    div.append(strong, small);
    container.appendChild(div);
}

function removeEmpty() {
    document.getElementById('nocookies')?.remove();
}

// Updates the counter, search filter and empty states
function refreshState() {
    const cards = [...container.querySelectorAll('.cookie')];
    const saved = cards.filter(card => card._cookie);
    countPill.textContent = saved.length;

    const q = searchInput.value.trim().toLowerCase();
    let visible = 0;
    for (const card of cards) {
        const c = card._cookie;
        const match = !q || !c || `${c.name}\n${c.value}`.toLowerCase().includes(q);
        card.hidden = !match;
        if (match) visible++;
    }

    removeEmpty();
    if (cards.length === 0) {
        showEmpty(t('noCookies'), t('noCookiesHint'));
    } else if (visible === 0) {
        showEmpty(t('noMatches'), t('noMatchesHint', searchInput.value.trim()));
    }
}

// Creates the accordion item for a cookie (or an empty one if cookie is null)
function createCard(cookie) {
    const card = template.content.firstElementChild.cloneNode(true);
    const f = name => card.querySelector(`[name="${name}"]`);
    const fields = {
        name: f('name'), value: f('value'), domain: f('domain'), path: f('path'),
        expires: f('expires'), sameSite: f('sameSite'),
        hostOnly: f('hostOnly'), session: f('session'), secure: f('secure'), httpOnly: f('httpOnly'),
    };
    card._cookie = cookie;
    card._fields = fields;

    const c = cookie ?? {
        name: '', value: '', domain: tabHost, path: '/', hostOnly: true, session: true,
        secure: false, httpOnly: false, sameSite: 'unspecified',
    };

    if (cookie) card.dataset.key = keyOf(cookie);
    else card.classList.add('is-new');

    // Header
    card.querySelector('.cookie-name').textContent = c.name;
    card.querySelector('.cookie-preview').textContent = c.value.slice(0, 80);
    if (c.secure) card.querySelector('.cookie-flags').insertAdjacentHTML('beforeend', `<span title="${t('flagSecure')}">${icon('lock')}</span>`);
    fields.name.addEventListener('input', () => {
        card.querySelector('.cookie-name').textContent = fields.name.value;
    });

    // Basic fields
    fields.name.value = c.name;
    fields.value.value = c.value;

    // Advanced fields
    const adv = card.querySelector('.advanced');
    if (!advanced) {
        adv.remove();
    } else {
        fields.domain.value = c.domain;
        fields.domain.disabled = c.hostOnly;
        fields.path.value = c.path;
        fields.sameSite.value = c.sameSite || 'unspecified';
        fields.hostOnly.checked = c.hostOnly;
        fields.session.checked = c.session;
        fields.secure.checked = c.secure;
        fields.httpOnly.checked = c.httpOnly;
        setExpiryField(fields, c);

        fields.hostOnly.addEventListener('change', () => {
            fields.domain.disabled = fields.hostOnly.checked;
            if (fields.hostOnly.checked) fields.domain.value = cookie?.hostOnly ? cookie.domain : tabHost;
        });
        fields.session.addEventListener('change', () => setExpiryField(fields, { ...c, session: fields.session.checked }));
        // SameSite=None only works on secure cookies
        fields.sameSite.addEventListener('change', () => {
            if (fields.sameSite.value === 'no_restriction') fields.secure.checked = true;
        });
    }

    // Only one cookie open at a time
    card.addEventListener('toggle', () => {
        if (!card.open) return;
        container.querySelectorAll('.cookie[open]').forEach(other => { if (other !== card) other.open = false; });
    });

    // Ctrl/Cmd+Enter saves, Enter in single-line inputs too
    card.querySelector('.cookie-body').addEventListener('keydown', e => {
        if (e.key !== 'Enter' || e.isComposing) return;
        if (e.ctrlKey || e.metaKey || e.target.matches('input[type="text"]')) {
            e.preventDefault();
            saveCard(card);
        }
    });

    card.querySelector('.save').addEventListener('click', () => saveCard(card));
    card.querySelector('.delete').addEventListener('click', () => deleteCard(card));
    card.querySelector('.copy').addEventListener('click', () => copyText(fields.value.value, t('valueCopied')));

    return card;
}

function setExpiryField(fields, c) {
    const input = fields.expires;
    if (c.session) {
        input.value = '';
        input.disabled = true;
        input.title = t('noExpirationTip');
        return;
    }
    input.disabled = false;
    input.title = '';
    if (!input.value) {
        // Original expiration if there was one, otherwise one hour from now
        const fallback = Date.now() / 1000 + 3600;
        input.value = toLocalInput(Number.isFinite(c.expirationDate) ? c.expirationDate : fallback);
    }
}

// ---------- Actions ----------

// ---------- Add cookie section ----------

// Opens the "New cookie" section in place of the list
plusBtn.addEventListener('click', openAdd);

function openAdd() {
    if (addCard) return addCard._fields.name.focus();

    addCard = createCard(null);
    addCard.open = true;

    // The card's buttons become "Add cookie" and "Cancel"
    addCard.querySelector('.save span').textContent = t('addCookie');
    addCard.querySelector('.copy').remove();
    const cancel = addCard.querySelector('.delete');
    cancel.classList.remove('delete', 'btn-danger');
    cancel.classList.add('cancel');
    cancel.title = t('tipCancel');
    cancel.textContent = t('cancel');

    document.getElementById('add-host').textContent = tabHost;
    document.getElementById('add-form').replaceChildren(addCard);

    toolbar.hidden = true;
    container.hidden = true;
    plusBtn.hidden = true;
    addView.hidden = false;
    backBtn.title = t('backToList');
    window.scrollTo(0, 0);
    addCard._fields.name.focus();
}

function closeAdd() {
    if (!addCard) return;
    addCard = null;
    document.getElementById('add-form').replaceChildren();
    addView.hidden = true;
    toolbar.hidden = false;
    container.hidden = false;
    plusBtn.hidden = false;
    backBtn.title = t('goBack');
}

// While adding, the back arrow and Escape return to the list instead of leaving the page
backBtn.addEventListener('click', e => {
    if (!addCard) return;
    e.preventDefault();
    closeAdd();
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && addCard) {
        e.preventDefault();
        closeAdd();
    }
});

// Puts a card in the list keeping it sorted by name
function insertSorted(card) {
    const name = card._cookie.name;
    const next = [...container.querySelectorAll('.cookie')]
        .find(el => el._cookie && el._cookie.name.localeCompare(name) > 0);
    container.insertBefore(card, next ?? null);
}

searchInput.addEventListener('input', refreshState);

// Reads the form of a card and returns the cookie it describes
function readCard(card) {
    const original = card._cookie;
    const f = card._fields;
    const name = f.name.value.trim();
    const value = f.value.value;

    if (!advanced) {
        return original
            ? { ...original, name, value }
            : { name, value, domain: tabHost, path: '/', hostOnly: true, session: true, secure: false, httpOnly: false, sameSite: 'unspecified' };
    }

    const hostOnly = f.hostOnly.checked;
    const session = f.session.checked;
    const cookie = {
        name, value,
        hostOnly,
        domain: hostOnly ? (original?.hostOnly ? original.domain : tabHost) : f.domain.value.trim(),
        path: normalizePath(f.path.value),
        session,
        secure: f.secure.checked,
        httpOnly: f.httpOnly.checked,
        sameSite: f.sameSite.value,
        storeId: original?.storeId,
    };
    if (!session) {
        cookie.expirationDate = fromLocalInput(f.expires.value);
        if (!Number.isFinite(cookie.expirationDate)) throw new Error(t('errExpiration'));
    }
    if (!cookie.domain) throw new Error(t('errDomainRequired'));
    if (/[\/:\s]/.test(cookie.domain)) throw new Error(t('errDomainFormat'));
    return cookie;
}

async function saveCard(card) {
    // Enter / Ctrl+Enter can fire while a save is already running
    if (card._busy) return;
    const original = card._cookie;
    const btn = card.querySelector('.save');

    let cookie;
    try {
        cookie = readCard(card);
        if (!cookie.name) throw new Error(t('errNameRequired'));
    } catch (e) {
        toast(e.message, 'error');
        return;
    }

    card._busy = true;
    btn.disabled = true;
    // Renaming / moving a cookie means removing the old one first
    const moved = original && keyOf(original) !== keyOf(cookie);
    try {
        if (moved) await removeCookie(original, tab.url);
        await setCookie(toSetDetails(cookie, tab.url));
    } catch (e) {
        if (moved) await setCookie(toSetDetails(original, tab.url)).catch(() => {});
        toast(e.message || t('errSaving'), 'error', 3500);
        btn.disabled = false;
        card._busy = false;
        return;
    }

    // Re-read the stored cookie so the card shows exactly what the browser kept
    // (a new cookie has no storeId until the browser assigns one)
    const fresh = (await getCookies(tab.url)).find(c => keyOf(c) === keyOf({ ...cookie, storeId: cookie.storeId || c.storeId }));

    const isAdd = card === addCard;

    if (!fresh) {
        if (isAdd) closeAdd(); else card.remove();
        refreshState();
        const expired = Number.isFinite(cookie.expirationDate) && cookie.expirationDate * 1000 < Date.now();
        toast(expired ? t('expiredRemoved') : t('savedNotVisible'), 'info', 3500);
        return;
    }

    // If this overwrote another cookie that was already listed, drop the duplicate
    const duplicates = [...container.querySelectorAll(`.cookie[data-key="${CSS.escape(keyOf(fresh))}"]`)].filter(el => el !== card);
    duplicates.forEach(el => el.remove());

    const newCard = createCard(fresh);
    if (isAdd) {
        closeAdd();
        searchInput.value = ''; // make sure the new cookie isn't hidden by a search
        insertSorted(newCard);
        newCard.classList.add('just-added');
    } else {
        card.replaceWith(newCard);
    }
    newCard.open = true;
    refreshState();
    newCard.scrollIntoView({ block: isAdd ? 'center' : 'nearest' });
    const message = !isAdd ? t('cookieSaved')
        : duplicates.length ? t('cookieReplaced', fresh.name)
        : t('cookieAdded', fresh.name);
    toast(message, 'success');
}

async function deleteCard(card) {
    if (card === addCard) return closeAdd(); // "Cancel" in the New cookie section
    if (card._busy) return;
    card._busy = true;
    const cookie = card._cookie;
    if (cookie) {
        try {
            await removeCookie(cookie, tab.url);
        } catch (e) {
            toast(e.message || t('errDeleting'), 'error');
            card._busy = false;
            return;
        }
        toast(t('cookieDeleted', cookie.name), 'success');
    }
    card.classList.add('removing');
    setTimeout(() => { card.remove(); refreshState(); }, 180);
}
