// Rekap nilai (admin): tampilan, filter, dan unduhan PDF/Excel yang dibuat di peramban.
// Pustaka dimuat dari CDN hanya saat tombol unduh ditekan. Wajib token (diteruskan dari admin.js).
(() => {
  const { api, esc, todayJakarta, fmtTgl, JENIS, skeleton, emptyState, paginate, pagerHtml, toast } = App;
  const $ = s => document.querySelector(s);
  const LIB = {
    xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    auto: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
  };
  const GRUP = { kelasprodistik: 'Kelas PRODISTIK', kelasasal: 'Kelas asal' };
  const JUDUL = { PROPOSAL: 'SEMINAR PROPOSAL', SIDANG_AKHIR: 'SIDANG AKHIR' };
  const S = { data: null, f: {}, page: 1, seq: 0, token: () => '' };

  /* ---------- Fungsi murni (dipakai tampilan, PDF, dan Excel) ---------- */
  const kelasLabel = v => String(v || '').trim() || 'Tanpa kelas';
  const fmt = n => (n == null || n === '' || isNaN(n)) ? '–' : Number(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const maksPenguji = rows => Math.max(1, ...rows.map(r => (r.penguji || []).length));
  const maksIndikator = rows => Math.max(1, ...rows.map(r => Math.max(0, ...(r.penguji || []).map(p => (p.nilai || []).length))));

  function kelompokkan(rows, kunci) {
    const m = new Map();
    rows.forEach(r => { const l = kelasLabel(r[kunci]); if (!m.has(l)) m.set(l, []); m.get(l).push(r); });
    return [...m.entries()]
      .sort((a, b) => a[0] === 'Tanpa kelas' ? 1 : b[0] === 'Tanpa kelas' ? -1 : a[0].localeCompare(b[0], 'id', { numeric: true }))
      .map(([label, rs]) => ({ label, rows: rs.slice().sort((x, y) => String(x.namasiswa).localeCompare(String(y.namasiswa), 'id')) }));
  }

  function barisExcel(rows) {
    const P = maksPenguji(rows), I = maksIndikator(rows);
    const head = ['No', 'NISN', 'Nama siswa', 'Kelas asal', 'Kelas PRODISTIK', 'Jenis sidang', 'Ruang', 'Judul TA'];
    for (let k = 1; k <= P; k++) {
      head.push(`Penguji ${k}`);
      for (let i = 1; i <= I; i++) head.push(`P${k} Indikator ${i}`);
      head.push(`P${k} Nilai akhir`);
    }
    head.push('Rata-rata', 'Status');
    const body = rows.map((r, n) => {
      const row = [n + 1, String(r.nisn || ''), r.namasiswa, r.kelasasal || '', r.kelasprodistik || '', JENIS[r.jenissidang] || r.jenissidang, r.ruang || '', r.judulta || ''];
      for (let k = 0; k < P; k++) {
        const p = (r.penguji || [])[k];
        row.push(p ? p.namapenguji : '');
        for (let i = 0; i < I; i++) row.push(p && p.nilai && p.nilai[i] != null ? p.nilai[i] : '');
        row.push(p && p.nilaiakhir != null ? p.nilaiakhir : '');
      }
      row.push(r.ratarata != null ? r.ratarata : '', r.lengkap ? 'Lengkap' : 'Belum lengkap');
      return row;
    });
    return [head, ...body];
  }

  function namaSheet(label, used) {
    const b = String(label).replace(/[\[\]:*?\/\\]/g, '').slice(0, 28) || 'Sheet';
    let n = b, i = 2;
    while (used.has(n.toLowerCase())) n = b.slice(0, 26) + '_' + i++;
    used.add(n.toLowerCase());
    return n;
  }

  /* ---------- Tampilan ---------- */
  const filters = () => ({ jenisSidang: $('#rJenis').value, kelasProdistik: $('#rKP').value, kelasAsal: $('#rKA').value, tanggalDari: $('#rDari').value, tanggalSampai: $('#rSampai').value });
  const kunciGrup = () => $('#rKelompok').value;

  function isiOpsi(id, opsi, semuaLabel) {
    const sel = $(id), now = sel.value;
    sel.innerHTML = `<option value="SEMUA">${semuaLabel}</option>` + (opsi || []).map(o => `<option value="${esc(o.nilai)}">${esc(o.label)}</option>`).join('');
    sel.value = (opsi || []).some(o => o.nilai === now) ? now : 'SEMUA';
  }

  function renderTabel() {
    const f = $('#rFrame'), d = S.data;
    if (!d.rows.length) {
      f.innerHTML = emptyState('Tidak ada peserta pada filter ini', 'Ubah filter atau rentang tanggal untuk melihat rekap nilai.', 'Atur ulang filter', 'rekapReset');
      $('#rRingkas').textContent = '';
      return;
    }
    const kunci = kunciGrup(), grup = kelompokkan(d.rows, kunci), rows = grup.flatMap(g => g.rows.map(r => ({ r, g: g.label })));
    const P = maksPenguji(d.rows), lengkap = d.rows.filter(r => r.lengkap).length;
    $('#rRingkas').textContent = `${d.rows.length} peserta dalam ${grup.length} kelompok. ${lengkap} sudah lengkap dinilai.`;
    const pg = paginate(rows, S.page, 50), off = (pg.page - 1) * 50;
    f.innerHTML = `<div class="scroll"><table><thead><tr><th>No</th><th>${GRUP[kunci]}</th><th>NISN</th><th>Nama siswa</th><th>Jenis sidang</th><th>Ruang</th>` +
      Array.from({ length: P }, (_, k) => `<th>Penguji ${k + 1}</th>`).join('') + '<th>Rata-rata</th></tr></thead><tbody>' +
      pg.items.map(({ r, g }, i) => `<tr><td class="num">${off + i + 1}</td><td>${esc(g)}</td><td>${esc(r.nisn)}</td><td><b>${esc(r.namasiswa)}</b></td>` +
        `<td>${esc(JENIS[r.jenissidang] || r.jenissidang)}</td><td>${esc(r.ruang)}</td>` +
        Array.from({ length: P }, (_, k) => { const p = (r.penguji || [])[k]; return `<td class="num">${p ? `${p.nilaiakhir != null ? fmt(p.nilaiakhir) : '–'}<div class="meta">${esc(p.namapenguji)}</div>` : '–'}</td>`; }).join('') +
        `<td class="num">${r.lengkap ? `<b>${fmt(r.ratarata)}</b>` : `<span class="muted">Belum lengkap (${r.jumlahnilai}/${r.jumlahpenguji})</span>`}</td></tr>`).join('') +
      '</tbody></table></div>' + pagerHtml(pg).replace(/data-pg=/g, 'data-rpg=');
  }

  async function load() {
    const my = ++S.seq, f = $('#rFrame');
    f.innerHTML = skeleton(6);
    S.f = filters();
    try {
      const d = await api('adminGetRekap', { token: S.token(), ...S.f });
      if (my !== S.seq) return;
      S.data = d; S.page = 1;
      isiOpsi('#rKP', d.opsi.kelasprodistik, 'Semua kelas PRODISTIK');
      isiOpsi('#rKA', d.opsi.kelasasal, 'Semua kelas asal');
      renderTabel();
    } catch (e) {
      if (my !== S.seq) return;
      S.data = null;
      f.innerHTML = emptyState('Rekap tidak dapat dimuat', e.message, 'Muat ulang', 'rekapReload');
    }
  }

  /* ---------- Unduhan ---------- */
  const muat = src => new Promise((ok, gagal) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => gagal(new Error('Pustaka unduhan tidak dapat dimuat. Periksa koneksi internet, lalu coba lagi.'));
    document.head.appendChild(s);
  });

  const namaFile = ext => {
    const j = S.f.jenisSidang === 'PROPOSAL' ? 'Proposal' : S.f.jenisSidang === 'SIDANG_AKHIR' ? 'SidangAkhir' : 'Semua';
    return `Rekap_Nilai_${j}_${todayJakarta().replace(/-/g, '')}.${ext}`;
  };

  async function jalankan(btn, teks, fn) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    if (!S.data || !S.data.rows.length) return toast('Tidak ada data untuk diunduh. Ubah filter terlebih dahulu.', 'err');
    const lama = btn.textContent;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = teks;
    try { await fn(); }
    catch (e) { toast(`Unduhan belum berhasil. ${e.message}`, 'err'); }
    finally { btn.removeAttribute('aria-busy'); btn.textContent = lama; }
  }

  function buatPdf() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14;
    const meta = S.data.meta, kunci = kunciGrup(), lain = kunci === 'kelasprodistik' ? 'kelasasal' : 'kelasprodistik';
    const grup = kelompokkan(S.data.rows, kunci), P = maksPenguji(S.data.rows);
    const judul = 'REKAP NILAI ' + (JUDUL[S.f.jenisSidang] || 'SEMINAR PROPOSAL DAN SIDANG AKHIR') + ' PRODISTIK';
    const periode = S.f.tanggalDari || S.f.tanggalSampai
      ? `${S.f.tanggalDari ? fmtTgl(S.f.tanggalDari) : 'awal'} s.d. ${S.f.tanggalSampai ? fmtTgl(S.f.tanggalSampai) : 'akhir'}` : 'Semua tanggal';

    grup.forEach((g, gi) => {
      if (gi) doc.addPage();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
      doc.text(String(meta.sekolah || '').toUpperCase(), W / 2, 14, { align: 'center' });
      doc.setFontSize(11);
      doc.text(judul, W / 2, 20, { align: 'center' });
      doc.setLineWidth(0.4); doc.line(M, 23, W - M, 23);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      doc.text(`${GRUP[kunci]}: ${g.label}`, M, 29);
      doc.text(`Periode: ${periode}`, M, 34);
      doc.text(`Jumlah peserta: ${g.rows.length}`, W - M, 29, { align: 'right' });
      doc.text(`Dicetak: ${fmtTgl(todayJakarta())}`, W - M, 34, { align: 'right' });

      const head = [['No', 'NISN', 'Nama siswa', GRUP[lain], 'Jenis sidang', 'Ruang', ...Array.from({ length: P }, (_, k) => `Penguji ${k + 1}`), 'Rata-rata']];
      const body = g.rows.map((r, i) => [i + 1, r.nisn || '', r.namasiswa, r[lain] || '-', JENIS[r.jenissidang] || r.jenissidang, r.ruang || '-',
        ...Array.from({ length: P }, (_, k) => { const p = (r.penguji || [])[k]; return p ? `${p.nilaiakhir != null ? fmt(p.nilaiakhir) : '-'}\n${p.namapenguji}` : '-'; }),
        r.ratarata != null ? fmt(r.ratarata) : 'Belum lengkap']);
      const kolom = { 0: { halign: 'center', cellWidth: 10 } };
      for (let c = 6; c <= 6 + P; c++) kolom[c] = { halign: 'center' };
      doc.autoTable({
        head, body, startY: 38, margin: { left: M, right: M }, theme: 'grid',
        styles: { fontSize: 8.5, cellPadding: 1.8, valign: 'middle', lineColor: [200, 208, 207] },
        headStyles: { fillColor: [14, 90, 90], textColor: 255, halign: 'center' }, columnStyles: kolom
      });

      let y = doc.lastAutoTable.finalY + 10;
      if (y + 40 > H - 14) { doc.addPage(); y = 24; }
      const x = W - M - 75;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(`${meta.kota ? meta.kota + ', ' : ''}${fmtTgl(todayJakarta())}`, x, y);
      doc.text(meta.ttdjabatan || '', x, y + 5);
      const nama = meta.ttdnama || '(............................................)';
      doc.setFont('helvetica', meta.ttdnama ? 'bold' : 'normal');
      doc.text(nama, x, y + 28);
      if (meta.ttdnama) doc.line(x, y + 29, x + doc.getTextWidth(nama), y + 29);
      if (meta.ttdnip) { doc.setFont('helvetica', 'normal'); doc.text('NIP. ' + meta.ttdnip, x, y + 34); }
    });

    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      doc.text(`Halaman ${i} dari ${n}`, W / 2, H - 6, { align: 'center' });
    }
    return doc;
  }

  function buatExcel() {
    const kunci = kunciGrup(), grup = kelompokkan(S.data.rows, kunci), used = new Set(), wb = XLSX.utils.book_new();
    const tambah = (nama, rows) => {
      const aoa = barisExcel(rows), ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = aoa[0].map(h => ({ wch: h === 'Nama siswa' ? 28 : h === 'Judul TA' ? 40 : Math.max(10, String(h).length + 2) }));
      XLSX.utils.book_append_sheet(wb, ws, namaSheet(nama, used));
    };
    tambah('Semua', grup.flatMap(g => g.rows));
    grup.forEach(g => tambah(g.label, g.rows));
    XLSX.writeFile(wb, namaFile('xlsx'));
  }

  /* ---------- Render ---------- */
  function render(panel, getToken) {
    S.token = getToken;
    S.page = 1;
    panel.innerHTML = `
      <div class="head">
        <div><h1>Rekap nilai</h1><p class="muted">Nilai akhir tiap penguji dan rata-rata per peserta. Unduh sebagai PDF atau Excel.</p></div>
        <div class="actions">
          <button class="btn secondary" id="rPratinjau" type="button">Pratinjau PDF</button>
          <button class="btn secondary" id="rExcel" type="button">Unduh Excel</button>
          <button class="btn" id="rPdf" type="button">Unduh PDF</button>
        </div>
      </div>
      <div class="fpanel">
        <div class="field"><label for="rJenis">Jenis sidang</label><select id="rJenis"><option value="SEMUA">Semua</option><option value="PROPOSAL">Seminar Proposal</option><option value="SIDANG_AKHIR">Sidang Akhir</option></select></div>
        <div class="field"><label for="rKP">Kelas PRODISTIK</label><select id="rKP"><option value="SEMUA">Semua kelas PRODISTIK</option></select></div>
        <div class="field"><label for="rKA">Kelas asal</label><select id="rKA"><option value="SEMUA">Semua kelas asal</option></select></div>
        <div class="field"><label for="rDari">Dari tanggal</label><input id="rDari" type="date"></div>
        <div class="field"><label for="rSampai">Sampai tanggal</label><input id="rSampai" type="date"></div>
        <div class="field"><label for="rKelompok">Kelompokkan menurut</label><select id="rKelompok"><option value="kelasprodistik">Kelas PRODISTIK</option><option value="kelasasal">Kelas asal</option></select><p class="hint">Satu halaman PDF dan satu sheet Excel per kelompok.</p></div>
      </div>
      <p class="muted" id="rRingkas" aria-live="polite"></p>
      <div class="frame" id="rFrame" aria-live="polite"></div>`;

    ['rJenis', 'rKP', 'rKA', 'rDari', 'rSampai'].forEach(id => $('#' + id).addEventListener('change', load));
    $('#rKelompok').addEventListener('change', () => { S.page = 1; if (S.data) renderTabel(); });
    $('#rPdf').addEventListener('click', e => jalankan(e.currentTarget, 'Menyiapkan PDF…', async () => {
      await muat(LIB.pdf); await muat(LIB.auto);
      buatPdf().save(namaFile('pdf'));
    }));
    $('#rPratinjau').addEventListener('click', async e => {
      const w = window.open('', '_blank'); // dibuka segera agar tidak diblokir peramban
      let ok = false;
      await jalankan(e.currentTarget, 'Menyiapkan…', async () => {
        await muat(LIB.pdf); await muat(LIB.auto);
        const url = buatPdf().output('bloburl');
        if (!w) throw new Error('Jendela pratinjau diblokir. Izinkan pop-up untuk situs ini.');
        w.location.href = url;
        ok = true;
      });
      if (!ok && w) { try { w.close(); } catch (x) {} }
    });
    $('#rExcel').addEventListener('click', e => jalankan(e.currentTarget, 'Menyiapkan Excel…', async () => { await muat(LIB.xlsx); buatExcel(); }));
    $('#rFrame').addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a) {
        if (a.dataset.act === 'rekapReset') { ['rJenis', 'rKP', 'rKA'].forEach(id => ($('#' + id).value = 'SEMUA')); $('#rDari').value = ''; $('#rSampai').value = ''; load(); }
        if (a.dataset.act === 'rekapReload') load();
        return;
      }
      const p = e.target.closest('[data-rpg]');
      if (p && p.getAttribute('aria-disabled') !== 'true') { S.page += +p.dataset.rpg; renderTabel(); }
    });
    load();
  }

  window.Rekap = { render, _t: { kelompokkan, barisExcel, namaSheet, maksPenguji, fmt } };
})();
