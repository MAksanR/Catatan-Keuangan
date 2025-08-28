/* app.js - perbaikan struktur + UX
   - fungsi modular
   - format IDR
   - validasi input
   - edit mode jelas
   - filter, sort, export/import
*/

(() => {
  // ---- constants & helpers ----
  const LS_KEY = 'catatan_keuangan_v2';

  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));

  const fmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

  const nowISO = () => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  };

  const genId = () => Date.now() + Math.floor(Math.random() * 999);

  // ---- state ----
  let transactions = [];

  // ---- persistence ----
  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      transactions = raw ? JSON.parse(raw) : [];
      // normalize
      transactions = transactions.map(t => ({
        id: Number(t.id) || genId(),
        date: String(t.date || nowISO()),
        type: t.type === 'income' ? 'income' : 'expense',
        category: String(t.category || 'Lainnya'),
        note: String(t.note || ''),
        amount: Math.max(0, Math.round(Number(t.amount) || 0))
      }));
    } catch (e) {
      console.error('Load error', e);
      transactions = [];
    }
  }

  function save() {
    localStorage.setItem(LS_KEY, JSON.stringify(transactions));
  }

  // ---- UI render ----
  function renderSummary() {
    const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const balance = income - expense;
    $('#totalIncome').textContent = fmt.format(income);
    $('#totalExpense').textContent = fmt.format(expense);
    $('#balance').textContent = fmt.format(balance);
  }

  function escapeHtml(s = '') {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function getFilters() {
    return {
      q: ($('#search').value || '').trim().toLowerCase(),
      type: $('#filterType').value,
      from: $('#from').value,
      to: $('#to').value,
      sort: $('#sortBy').value
    };
  }

  function applyFilters(list) {
    const f = getFilters();
    let out = list.filter(t => {
      if (f.type !== 'all' && t.type !== f.type) return false;
      if (f.from && t.date < f.from) return false;
      if (f.to && t.date > f.to) return false;
      if (f.q) {
        const hay = (t.category + ' ' + t.note).toLowerCase();
        if (!hay.includes(f.q)) return false;
      }
      return true;
    });

    switch (f.sort) {
      case 'date_asc': out.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id); break;
      case 'amount_desc': out.sort((a, b) => b.amount - a.amount); break;
      case 'amount_asc': out.sort((a, b) => a.amount - b.amount); break;
      default: out.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id); // date_desc
    }
    return out;
  }

  function renderTable() {
    const body = $('#txBody');
    const rows = applyFilters(transactions).map(t => {
      return `
        <tr data-id="${t.id}">
          <td>${escapeHtml(t.date)}</td>
          <td><span class="tag ${t.type}">${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
          <td>${escapeHtml(t.category)}</td>
          <td>${escapeHtml(t.note)}</td>
          <td class="text-right">${fmt.format(t.amount)}</td>
          <td>
            <div class="actions-btns">
              <button class="btn" data-act="edit" title="Edit">Edit</button>
              <button class="btn secondary" data-act="delete" title="Hapus">Hapus</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    body.innerHTML = rows || `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:18px">Belum ada transaksi. Tambahkan transaksi pertama Anda.</td></tr>`;
  }

  // ---- form handling ----
  function setFormDefaults() {
    $('#date').value = nowISO();
    $('#type').value = 'expense';
    $('#category').value = '';
    $('#amount').value = '';
    $('#note').value = '';
    $('#txId').value = '';
    $('#editModeLabel').style.display = 'none';
    $('#cancelEditBtn').style.display = 'none';
    $('#formTitle').textContent = 'Tambah Transaksi';
    $('#saveBtn').textContent = 'Simpan';
  }

  function validateForm(data) {
    if (!data.date) { alert('Pilih tanggal'); return false; }
    if (!data.category.trim()) { alert('Isi kategori'); return false; }
    if (!(Number.isFinite(data.amount) && data.amount > 0)) { alert('Jumlah harus lebih besar dari 0'); return false; }
    return true;
  }

  function fillFormForEdit(tx) {
    $('#txId').value = tx.id;
    $('#date').value = tx.date;
    $('#type').value = tx.type;
    $('#category').value = tx.category;
    $('#amount').value = tx.amount;
    $('#note').value = tx.note;
    $('#editModeLabel').style.display = 'inline-block';
    $('#cancelEditBtn').style.display = 'inline-block';
    $('#formTitle').textContent = 'Edit Transaksi';
    $('#saveBtn').textContent = 'Perbarui';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---- actions ----
  function addOrUpdateTransaction(ev) {
    ev.preventDefault();
    const idVal = $('#txId').value;
    const payload = {
      id: idVal ? Number(idVal) : genId(),
      date: $('#date').value,
      type: $('#type').value,
      category: ($('#category').value || '').trim(),
      note: ($('#note').value || '').trim(),
      amount: Math.max(0, Math.round(Number($('#amount').value || 0)))
    };

    if (!validateForm(payload)) return;

    const idx = transactions.findIndex(t => t.id === payload.id);
    if (idx >= 0) transactions[idx] = payload;
    else transactions.push(payload);

    save();
    renderTable();
    renderSummary();
    setFormDefaults();
  }

  function onTableClick(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const tr = btn.closest('tr');
    const id = Number(tr.getAttribute('data-id'));
    const act = btn.getAttribute('data-act');

    if (act === 'edit') {
      const tx = transactions.find(t => t.id === id);
      if (!tx) return alert('Transaksi tidak ditemukan');
      fillFormForEdit(tx);
    } else if (act === 'delete') {
      if (!confirm('Hapus transaksi ini?')) return;
      transactions = transactions.filter(t => t.id !== id);
      save();
      renderTable();
      renderSummary();
    }
  }

  function exportCSV() {
    const rows = [['Tanggal', 'Tipe', 'Kategori', 'Catatan', 'Jumlah']];
    applyFilters(transactions).forEach(t => {
      rows.push([t.date, t.type, t.category, t.note, t.amount]);
    });
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catatan-keuangan.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function importJSON(file) {
    try {
      const text = await file.text();
      const arr = JSON.parse(text);
      if (!Array.isArray(arr)) throw new Error('Format JSON salah (harus array transaksi)');
      const cleaned = arr.map(x => ({
        id: Number(x.id) || genId(),
        date: String(x.date || nowISO()),
        type: x.type === 'income' ? 'income' : 'expense',
        category: String(x.category || 'Lainnya'),
        note: String(x.note || ''),
        amount: Math.max(0, Math.round(Number(x.amount || 0)))
      }));
      // merge: append imported items after existing ones
      transactions = transactions.concat(cleaned);
      save();
      renderTable();
      renderSummary();
      alert('Impor selesai');
    } catch (err) {
      alert('Gagal impor: ' + (err.message || err));
    }
  }

  function clearAll() {
    if (!confirm('Hapus semua transaksi? Tindakan ini tidak bisa dibatalkan.')) return;
    transactions = [];
    save();
    renderTable();
    renderSummary();
  }

  // ---- init & event binding ----
  function init() {
    // set defaults
    load();
    setFormDefaults();
    // populate date default
    if (!$('#date').value) $('#date').value = nowISO();

    renderTable();
    renderSummary();

    // events
    $('#txForm').addEventListener('submit', addOrUpdateTransaction);
    $('#txBody').addEventListener('click', onTableClick);
    $('#exportCsv').addEventListener('click', exportCSV);
    $('#importFile').addEventListener('change', (ev) => {
      const file = ev.target.files[0];
      if (file) importJSON(file);
      ev.target.value = '';
    });
    $('#clearAllBtn').addEventListener('click', clearAll);

    // filter controls
    ['#search', '#filterType', '#from', '#to', '#sortBy'].forEach(sel => {
      const el = $(sel);
      if (!el) return;
      el.addEventListener('input', () => renderTable());
      el.addEventListener('change', () => renderTable());
    });

    // cancel edit
    $('#cancelEditBtn').addEventListener('click', setFormDefaults);

    // mobile nav
    $('#hamb').addEventListener('click', () => {
      $('#navLinks').classList.toggle('show');
    });

    // nav link close on click (mobile)
    $$('.nav-link').forEach(a => a.addEventListener('click', () => {
      $('#navLinks').classList.remove('show');
    }));
  }

  // run
  init();
})();
