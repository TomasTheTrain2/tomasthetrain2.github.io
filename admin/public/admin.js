'use strict';

/* Portfolio admin — runs only on your computer (node admin/server.js). */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  va: null,          // content/visual-art.json being edited
  savedText: '',     // last saved version (for "undo unsaved changes")
  media: {},         // content/media.json → web-sized copies for thumbnails
  collectionId: null,
};

const CROPS = ['', '1:1', '4:5', '3:4', '2:3', '3:2', '4:3', '16:9', '2.39:1'];

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function api(url, options = {}) {
  const res = await fetch(url, { cache: 'no-store', ...options });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function flash(el, text, kind = 'success') {
  el.textContent = text;
  el.className = `status-inline ${kind}`;
  if (kind === 'success') setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, 4000);
}

/* ------------------------------------------------------------------------
   Tabs
   ------------------------------------------------------------------------ */
$$('.admin-tabs button').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.admin-tabs button').forEach((b) => b.classList.toggle('is-active', b === btn));
    $$('main > .panel').forEach((p) => { p.hidden = p.id !== `panel-${btn.dataset.panel}`; });
    if (btn.dataset.panel === 'publish') loadChanges();
    if (btn.dataset.panel === 'upload') loadFolders();
    if (btn.dataset.panel === 'edit') loadContentFile();
  });
});

window.addEventListener('beforeunload', (e) => {
  if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
});

/* ------------------------------------------------------------------------
   Item helpers (mirror js/main.js)
   ------------------------------------------------------------------------ */
function toObj(item) {
  return typeof item === 'string' ? { file: item } : { ...item };
}

// Drop empty options so the JSON stays tidy; a bare file becomes a string.
function compact(item) {
  const out = {};
  Object.entries(item).forEach(([k, v]) => {
    if (v === '' || v == null || v === false) return;
    out[k] = v;
  });
  const keys = Object.keys(out);
  return keys.length === 1 && keys[0] === 'file' ? out.file : out;
}

function resolveFile(file, folder) {
  if (!file) return '';
  if (/^(https?:)?\/\//.test(file) || /^(assets|content)\//.test(file)) return file;
  return (folder.endsWith('/') ? folder : folder + '/') + file;
}

function thumbFor(path) {
  const info = state.media[path];
  return '/' + ((info && info.small) || path);
}

function rowItems(row) {
  return Array.isArray(row) ? row : (row.items || row.images || []);
}

function setRowItems(rows, r, items) {
  if (Array.isArray(rows[r])) rows[r] = items;
  else rows[r] = { ...rows[r], items };
}

function currentCollection() {
  return state.va.collections.find((c) => c.id === state.collectionId);
}

function folderOf(c) {
  return c.folder || `assets/visual-art/${c.id}/`;
}

function isDirty() {
  return state.va && JSON.stringify(state.va, null, 2) !== state.savedText;
}

function markDirty() {
  $('#arrangeStatus').textContent = isDirty() ? 'Unsaved changes' : '';
  $('#arrangeStatus').className = 'status-inline warn';
}

/* ------------------------------------------------------------------------
   Arrange Visual Art
   ------------------------------------------------------------------------ */
async function loadVisualArt() {
  const [va, media] = await Promise.all([
    api('/api/content/visual-art'),
    fetch('/content/media.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({})),
  ]);
  state.va = va.data;
  state.va.collections = state.va.collections || [];
  state.savedText = JSON.stringify(state.va, null, 2);
  state.media = (media && media.images) || {};

  const sel = $('#collectionSelect');
  sel.innerHTML = state.va.collections.map((c) => `<option value="${esc(c.id)}">${esc(c.title || c.id)}</option>`).join('');
  if (!state.collectionId || !currentCollection()) state.collectionId = state.va.collections[0] && state.va.collections[0].id;
  sel.value = state.collectionId;
  renderCollection();
}

$('#collectionSelect').addEventListener('change', (e) => {
  state.collectionId = e.target.value;
  renderCollection();
});

function renderCollection() {
  const c = currentCollection();
  if (!c) return;
  $('#collectionTitle').value = c.title || '';
  $('#collectionDescription').value = c.description || '';
  $('#collectionShowTitles').checked = c.showTitles === true;
  $('#collectionHidden').checked = c.hidden === true;
  c.sections = c.sections || [];
  renderSections();
  renderUnused();
  const frame = $('#previewFrame');
  const want = `/visual-art.html#${encodeURIComponent(c.id)}`;
  if (!frame.src.endsWith(want)) frame.src = want;
  markDirty();
}

['collectionTitle', 'collectionDescription'].forEach((id) => {
  $('#' + id).addEventListener('input', (e) => {
    const key = id === 'collectionTitle' ? 'title' : 'description';
    currentCollection()[key] = e.target.value;
    if (key === 'title') $(`#collectionSelect option[value="${CSS.escape(state.collectionId)}"]`).textContent = e.target.value || state.collectionId;
    markDirty();
  });
});
$('#collectionShowTitles').addEventListener('change', (e) => {
  const c = currentCollection();
  if (e.target.checked) c.showTitles = true; else delete c.showTitles;
  markDirty();
});
$('#collectionHidden').addEventListener('change', (e) => {
  const c = currentCollection();
  if (e.target.checked) c.hidden = true; else delete c.hidden;
  markDirty();
});

function cardHtml(item, s, r, i, layout, folder) {
  const it = toObj(item);
  const path = resolveFile(it.file, folder);
  const cropOptions = CROPS.map((v) => `<option value="${v}"${(it.crop || '') === v ? ' selected' : ''}>${v || 'no crop'}</option>`).join('');
  const isRows = layout === 'rows';
  const where = `data-s="${s}" data-r="${r}" data-i="${i}"`;
  return `
    <div class="card${it.hidden ? ' is-hidden' : ''}" ${where}>
      <img class="thumb" src="${esc(thumbFor(path))}" alt="" loading="lazy">
      <div class="card-fields">
        <input type="text" data-field="title" value="${esc(it.title || '')}" placeholder="Title">
        <input type="text" data-field="caption" value="${esc(it.caption || '')}" placeholder="Caption (optional)">
        <div class="card-opts">
          ${isRows ? `<label title="Leave empty for automatic: same height, no cropping">Width % <input type="number" min="5" max="100" step="5" data-field="width" value="${esc(it.width || '')}"></label>` : ''}
          ${layout === 'grid' ? `<label>Span <input type="number" min="1" max="4" data-field="span" value="${esc(it.span || '')}"></label>` : ''}
          ${layout === 'masonry' ? `<label class="check"><input type="checkbox" data-field="size" ${it.size === 'full' ? 'checked' : ''}> full width</label>` : ''}
          <label>Crop <select data-field="crop">${cropOptions}</select></label>
          ${it.crop ? `<label title="Which part to keep when cropping, e.g. center, top, 30% 60%">Focus <input type="text" data-field="position" value="${esc(it.position || '')}" placeholder="center"></label>` : ''}
          <label class="check"><input type="checkbox" data-field="hidden" ${it.hidden ? 'checked' : ''}> hidden</label>
        </div>
        <div class="file-path" title="${esc(path)}">${esc(it.file)}</div>
      </div>
      <div class="card-actions">
        <button type="button" class="icon" data-action="left" title="Move earlier">←</button>
        <button type="button" class="icon" data-action="right" title="Move later">→</button>
        ${isRows ? `
          <button type="button" class="icon" data-action="up" title="Move to the row above">↑</button>
          <button type="button" class="icon" data-action="down" title="Move to the row below">↓</button>
          <button type="button" class="icon" data-action="own" title="Put on its own row">⤓</button>` : ''}
        <button type="button" class="icon danger" data-action="remove" title="Remove from gallery (the file is kept)">✕</button>
      </div>
    </div>`;
}

function renderSections() {
  const c = currentCollection();
  const folder = folderOf(c);
  $('#sections').innerHTML = c.sections.map((sec, s) => {
    const layout = sec.layout || (sec.rows ? 'rows' : 'masonry');
    const layoutSel = ['masonry', 'rows', 'grid', 'stack']
      .map((l) => `<option value="${l}"${l === layout ? ' selected' : ''}>${{
        masonry: 'Masonry (columns, natural proportions)',
        rows: 'Rows (you arrange each row)',
        grid: 'Grid (equal tiles)',
        stack: 'Stack (one under another)',
      }[l]}</option>`).join('');

    let body;
    if (layout === 'rows') {
      const rows = sec.rows || [];
      body = rows.map((row, r) => `
        <div class="row-box">
          <div class="row-head">
            <span>Row ${r + 1}${rowItems(row).length > 1 && !rowItems(row).some((x) => x.width) ? ' · automatic widths' : ''}</span>
            <span class="row-actions">
              <button type="button" class="icon" data-action="row-up" data-s="${s}" data-r="${r}" title="Move row up">↑</button>
              <button type="button" class="icon" data-action="row-down" data-s="${s}" data-r="${r}" title="Move row down">↓</button>
            </span>
          </div>
          <div class="row-items">${rowItems(row).map((it, i) => cardHtml(it, s, r, i, layout, folder)).join('') || '<p class="admin-note">Empty row</p>'}</div>
        </div>`).join('') || '<p class="admin-note">No rows yet — upload images or add unused files below.</p>';
    } else {
      body = `<div class="list-items">${(sec.images || []).map((it, i) => cardHtml(it, s, -1, i, layout, folder)).join('')}</div>`;
    }

    const extra = [];
    if (layout === 'masonry' || layout === 'grid') extra.push(`<label>Columns <input type="number" min="1" max="6" data-sfield="columns" value="${esc(sec.columns || 3)}"></label>`);
    if (layout === 'grid') extra.push(`<label>Tile shape <select data-sfield="aspect">${CROPS.map((v) => `<option value="${v}"${(sec.aspect || '') === v ? ' selected' : ''}>${v || 'natural'}</option>`).join('')}</select></label>`);
    if (layout === 'stack') extra.push(`<label>Max width (px) <input type="number" min="300" step="50" data-sfield="maxWidth" value="${esc(sec.maxWidth || '')}"></label>`);

    return `
      <div class="section-card" data-s="${s}">
        <div class="section-head">
          <strong>Section ${s + 1}</strong>
          <label>Heading <input type="text" data-sfield="title" value="${esc(sec.title || '')}" placeholder="(optional)"></label>
          <label>Layout <select data-sfield="layout">${layoutSel}</select></label>
          ${extra.join('')}
          <span class="spacer"></span>
          <button type="button" class="icon" data-action="sec-up" data-s="${s}" title="Move section up">↑</button>
          <button type="button" class="icon" data-action="sec-down" data-s="${s}" title="Move section down">↓</button>
          <button type="button" class="icon danger" data-action="sec-remove" data-s="${s}" title="Delete section (images go back to 'not in the gallery')">✕</button>
        </div>
        ${body}
      </div>`;
  }).join('');
}

function itemsOf(sec) {
  return (sec.layout || (sec.rows ? 'rows' : 'masonry')) === 'rows'
    ? (sec.rows || []).flatMap(rowItems)
    : (sec.images || []);
}

function cleanRows(sec) {
  if (sec.rows) sec.rows = sec.rows.filter((row) => rowItems(row).length);
}

// Editing fields on a card / section
$('#sections').addEventListener('input', onFieldChange);
$('#sections').addEventListener('change', onFieldChange);

function onFieldChange(e) {
  const el = e.target;
  const c = currentCollection();

  if (el.dataset.sfield) {
    const s = Number(el.closest('.section-card').dataset.s);
    const sec = c.sections[s];
    const key = el.dataset.sfield;
    if (key === 'layout') {
      if (e.type !== 'change') return;
      const all = itemsOf(sec);
      if (el.value === 'rows') {
        sec.rows = [];
        for (let i = 0; i < all.length; i += 2) sec.rows.push(all.slice(i, i + 2));
        delete sec.images;
      } else {
        sec.images = all;
        delete sec.rows;
      }
      sec.layout = el.value;
      renderSections();
    } else if (el.value === '') delete sec[key];
    else sec[key] = el.type === 'number' ? Number(el.value) : el.value;
    markDirty();
    return;
  }

  const field = el.dataset.field;
  if (!field) return;
  const card = el.closest('.card');
  const { s, r, i } = card.dataset;
  const sec = c.sections[Number(s)];
  const list = Number(r) >= 0 ? rowItems(sec.rows[Number(r)]) : sec.images;
  const it = toObj(list[Number(i)]);

  if (field === 'hidden') it.hidden = el.checked;
  else if (field === 'size') it.size = el.checked ? 'full' : '';
  else if (field === 'width' || field === 'span') it[field] = el.value ? Number(el.value) : '';
  else it[field] = el.value;

  list[Number(i)] = compact(it);
  if (Number(r) >= 0) setRowItems(sec.rows, Number(r), list);
  if (field === 'hidden') card.classList.toggle('is-hidden', el.checked);
  if ((field === 'crop' || field === 'width') && e.type === 'change') renderSections();
  markDirty();
}

// Buttons: move, regroup, remove
$('#sections').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const c = currentCollection();
  const action = btn.dataset.action;
  const card = btn.closest('.card');
  const s = Number((card || btn).dataset.s);
  const sec = c.sections[s];

  const swap = (arr, a, b) => { if (b < 0 || b >= arr.length) return; [arr[a], arr[b]] = [arr[b], arr[a]]; };

  if (action === 'sec-up') swap(c.sections, s, s - 1);
  else if (action === 'sec-down') swap(c.sections, s, s + 1);
  else if (action === 'sec-remove') {
    if (itemsOf(sec).length && !confirm('Delete this section? Its images stay in the folder and can be added back.')) return;
    c.sections.splice(s, 1);
  } else if (action === 'row-up' || action === 'row-down') {
    const r = Number(btn.dataset.r);
    swap(sec.rows, r, action === 'row-up' ? r - 1 : r + 1);
  } else if (card) {
    const r = Number(card.dataset.r);
    const i = Number(card.dataset.i);
    if (r < 0) {
      const list = sec.images;
      if (action === 'left') swap(list, i, i - 1);
      if (action === 'right') swap(list, i, i + 1);
      if (action === 'remove') list.splice(i, 1);
    } else {
      const items = rowItems(sec.rows[r]).slice();
      const [it] = items.splice(i, 1);
      if (action === 'left' || action === 'right') {
        items.splice(Math.max(0, Math.min(items.length, i + (action === 'left' ? -1 : 1))), 0, it);
        // moving past the end of a row carries the image into the next/previous row
        if (action === 'left' && i === 0 && r > 0) {
          items.shift();
          setRowItems(sec.rows, r - 1, rowItems(sec.rows[r - 1]).concat([it]));
        } else if (action === 'right' && i === rowItems(sec.rows[r]).length - 1 && r < sec.rows.length - 1) {
          items.pop();
          setRowItems(sec.rows, r + 1, [it].concat(rowItems(sec.rows[r + 1])));
        }
        setRowItems(sec.rows, r, items);
      } else if (action === 'up') {
        setRowItems(sec.rows, r, items);
        if (r === 0) sec.rows.unshift([it]);
        else setRowItems(sec.rows, r - 1, rowItems(sec.rows[r - 1]).concat([it]));
      } else if (action === 'down') {
        setRowItems(sec.rows, r, items);
        if (r === sec.rows.length - 1) sec.rows.push([it]);
        else setRowItems(sec.rows, r + 1, [it].concat(rowItems(sec.rows[r + 1])));
      } else if (action === 'own') {
        setRowItems(sec.rows, r, items);
        sec.rows.splice(r + 1, 0, [it]);
      } else if (action === 'remove') {
        setRowItems(sec.rows, r, items);
      }
      cleanRows(sec);
    }
  }
  renderSections();
  renderUnused();
  markDirty();
});

$('#addSectionBtn').addEventListener('click', () => {
  currentCollection().sections.push({ title: '', layout: 'rows', rows: [] });
  renderSections();
  markDirty();
});

// Adds files to the last section of the current collection.
function appendToCollection(files) {
  const c = currentCollection();
  if (!c.sections.length) c.sections.push({ layout: 'rows', rows: [] });
  const sec = c.sections[c.sections.length - 1];
  const layout = sec.layout || (sec.rows ? 'rows' : 'masonry');
  if (layout === 'rows') {
    sec.rows = sec.rows || [];
    for (let i = 0; i < files.length; i += 2) sec.rows.push(files.slice(i, i + 2));
  } else {
    sec.images = (sec.images || []).concat(files);
  }
  renderSections();
  renderUnused();
  markDirty();
}

// Files sitting in the collection's folder that no section uses yet.
async function renderUnused() {
  const c = currentCollection();
  const folder = folderOf(c);
  const box = $('#unusedFiles');
  let files = [];
  try {
    files = (await api(`/api/files?folder=${encodeURIComponent(folder)}`)).files;
  } catch (e) { /* ignore */ }
  const used = new Set(c.sections.flatMap(itemsOf).map((it) => resolveFile(toObj(it).file, folder)));
  const unused = files.filter((f) => /\.(jpe?g|png|gif|webp|mp4|mov|m4v|webm)$/i.test(f) && !used.has(folder + f));
  if (!unused.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <h3>In the folder but not in the gallery <span class="admin-note">(${esc(folder)})</span></h3>
    <div class="unused-grid">
      ${unused.map((f) => `
        <button type="button" class="unused-item" data-file="${esc(f)}" title="Add to the last section">
          <img src="${esc(thumbFor(folder + f))}" alt="" loading="lazy">
          <span>+ ${esc(f)}</span>
        </button>`).join('')}
    </div>`;
}

$('#unusedFiles').addEventListener('click', (e) => {
  const btn = e.target.closest('.unused-item');
  if (btn) appendToCollection([btn.dataset.file]);
});

$('#collectionUpload').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  const c = currentCollection();
  const status = $('#arrangeStatus');
  flash(status, `Uploading ${files.length} file(s)…`, 'warn');
  try {
    const form = new FormData();
    form.append('folder', folderOf(c));
    files.forEach((f) => form.append('file', f));
    const data = await api('/api/upload', { method: 'POST', body: form });
    const media = await fetch('/content/media.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
    state.media = (media && media.images) || state.media;
    appendToCollection(data.saved.map((s) => s.name));
    flash(status, 'Uploaded — press Save to keep the new arrangement', 'warn');
  } catch (err) {
    flash(status, err.message, 'error');
  }
  e.target.value = '';
});

$('#saveArrangeBtn').addEventListener('click', async () => {
  const status = $('#arrangeStatus');
  try {
    await api('/api/content/visual-art', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: state.va }),
    });
    state.savedText = JSON.stringify(state.va, null, 2);
    flash(status, 'Saved', 'success');
    const frame = $('#previewFrame');
    frame.src = `/visual-art.html?t=${Date.now()}#${encodeURIComponent(state.collectionId)}`;
  } catch (err) {
    flash(status, err.message, 'error');
  }
});

$('#revertBtn').addEventListener('click', () => {
  if (!isDirty()) return;
  state.va = JSON.parse(state.savedText);
  renderCollection();
});

/* ------------------------------------------------------------------------
   Add files
   ------------------------------------------------------------------------ */
async function loadFolders() {
  try {
    const { folders } = await api('/api/folders');
    const sel = $('#folderSelect');
    const current = sel.value;
    sel.innerHTML = folders.map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join('');
    if (folders.includes(current)) sel.value = current;
  } catch (e) { /* ignore */ }
}

$('#replaceResume').addEventListener('change', (e) => {
  $('#folderSelect').disabled = e.target.checked;
  $('#newFolder').disabled = e.target.checked;
});

$('#uploadForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = $('#uploadStatus');
  const files = Array.from($('#uploadFiles').files || []);
  if (!files.length) return;
  const resume = $('#replaceResume').checked;
  const folder = resume ? 'assets/resume/' : ($('#newFolder').value.trim() || $('#folderSelect').value);

  const form = new FormData();
  form.append('folder', folder);
  if (resume) form.append('replaceName', 'resume.pdf');
  (resume ? files.slice(0, 1) : files).forEach((f) => form.append('file', f));

  status.hidden = false;
  status.className = 'status';
  status.textContent = 'Uploading…';
  try {
    const data = await api('/api/upload', { method: 'POST', body: form });
    status.className = 'status success';
    status.innerHTML = 'Saved:<br>' + data.saved.map((s) => `<code>${esc(s.file)}</code>`).join('<br>')
      + (resume ? '<br>The Résumé link on the site now points to this file.' : '<br>Use this path (or just the file name inside its folder) in a content file.');
    $('#uploadForm').reset();
    $('#folderSelect').disabled = false;
    $('#newFolder').disabled = false;
    loadFolders();
  } catch (err) {
    status.className = 'status error';
    status.textContent = err.message;
  }
});

/* ------------------------------------------------------------------------
   Edit content files
   ------------------------------------------------------------------------ */
let editLoadedText = '';

async function loadContentFile() {
  const name = $('#contentSelect').value;
  try {
    const data = await api(`/api/content/${name}`);
    $('#contentText').value = data.text;
    editLoadedText = data.text;
    $('#editStatus').textContent = '';
  } catch (err) {
    flash($('#editStatus'), err.message, 'error');
  }
}

$('#contentSelect').addEventListener('focus', (e) => { e.target.dataset.prev = e.target.value; });
$('#contentSelect').addEventListener('change', (e) => {
  if ($('#contentText').value !== editLoadedText && !confirm('Discard unsaved edits to the current file?')) {
    e.target.value = e.target.dataset.prev;
    return;
  }
  loadContentFile();
});
$('#reloadContentBtn').addEventListener('click', loadContentFile);

$('#saveContentBtn').addEventListener('click', async () => {
  const name = $('#contentSelect').value;
  const text = $('#contentText').value;
  try {
    JSON.parse(text);
  } catch (err) {
    flash($('#editStatus'), `Not saved — ${err.message}`, 'error');
    return;
  }
  try {
    await api(`/api/content/${name}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    editLoadedText = text;
    flash($('#editStatus'), 'Saved', 'success');
    if (name === 'visual-art') loadVisualArt();
  } catch (err) {
    flash($('#editStatus'), err.message, 'error');
  }
});

/* ------------------------------------------------------------------------
   Publish
   ------------------------------------------------------------------------ */
async function loadChanges() {
  const box = $('#changesList');
  try {
    const { changes } = await api('/api/status');
    box.innerHTML = changes.length
      ? `<p>${changes.length} changed file(s) waiting to be published:</p><pre>${esc(changes.slice(0, 40).join('\n'))}${changes.length > 40 ? '\n…' : ''}</pre>`
      : '<p class="admin-note">No unpublished changes.</p>';
  } catch (err) {
    box.textContent = err.message;
  }
}

$('#publishBtn').addEventListener('click', () => {
  if (isDirty()) {
    alert('You have unsaved changes in "Arrange Visual Art". Save them first.');
    return;
  }
  $('#publishConfirm').hidden = false;
});
$('#cancelPublishBtn').addEventListener('click', () => { $('#publishConfirm').hidden = true; });

$('#confirmPublishBtn').addEventListener('click', async () => {
  $('#publishConfirm').hidden = true;
  const out = $('#publishOutput');
  out.hidden = false;
  out.textContent = 'Publishing…';
  try {
    const res = await fetch('/api/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true, message: $('#commitMessage').value }),
    });
    const data = await res.json();
    out.textContent = (data.steps || []).map((s) =>
      `$ ${s.command}\n${s.stdout}${s.stderr}${s.note ? s.note + '\n' : ''}`).join('\n')
      + (data.ok ? '\n✓ Published. The live site updates in a minute or two.' : `\n✗ ${data.error || 'Something went wrong — see above.'}`);
    loadChanges();
  } catch (err) {
    out.textContent = err.message;
  }
});

/* ------------------------------------------------------------------------ */
loadVisualArt().catch((err) => flash($('#arrangeStatus'), err.message, 'error'));
