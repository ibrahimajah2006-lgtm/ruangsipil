import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
pdfjs.GlobalWorkerOptions.workerSrc = worker

/* ---------- penyimpanan ---------- */
const dbp = () => new Promise((ok, no) => {
  const r = indexedDB.open('ruang-sipil', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' })
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
const db = async (mode, fn) => {
  const d = await dbp()
  return new Promise((ok, no) => {
    const t = d.transaction('docs', mode), r = fn(t.objectStore('docs'))
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error)
  })
}
function useSaved(key, init) {
  const [v, set] = useState(() => {
    const fallback = () => (typeof init === 'function' ? init() : init)
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) return JSON.parse(raw) ?? fallback()
    } catch {}
    return fallback()
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch {} }, [key, v])
  return [v, set]
}
const day = (d = new Date()) => d.toLocaleDateString('en-CA')
const daysLeft = d => Math.round((new Date(d) - new Date(day())) / 864e5)
const uid = () => crypto.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2, 8))
const normQ = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ')
const emptyToday = () => ({ cards: 0, focusCount: 0, focusMin: 0, warmup: 0, warmupXp: 0 })

const MATKUL = [
  ['Ilmu Bumi', 'IBM', '#E07A5F'],
  ['Fisika', 'FIS', '#38BDF8'],
  ['MTK 1', 'MTK', '#A78BFA'],
  ['Menggambar Bangunan', 'MGB', '#2DD4BF'],
  ['Kemanusiaan dan Keimanan', 'KDK', '#D6C7AE'],
  ['Statika', 'STK', '#FB923C'],
  ['Kimia', 'KIM', '#22C55E'],
]
const MK_ALIAS = {
  'ilmu bumi': 'Ilmu Bumi', ibm: 'Ilmu Bumi', geologi: 'Ilmu Bumi',
  fisika: 'Fisika', 'fisika 1': 'Fisika', fis: 'Fisika',
  'mtk 1': 'MTK 1', mtk1: 'MTK 1', mtk: 'MTK 1', 'matematika 1': 'MTK 1', matematika: 'MTK 1', kalkulus: 'MTK 1',
  'menggambar bangunan': 'Menggambar Bangunan', mgb: 'Menggambar Bangunan', 'gambar teknik': 'Menggambar Bangunan', menggambar: 'Menggambar Bangunan',
  'kemanusiaan dan keimanan': 'Kemanusiaan dan Keimanan', kdk: 'Kemanusiaan dan Keimanan', kemanusiaan: 'Kemanusiaan dan Keimanan', keimanan: 'Kemanusiaan dan Keimanan',
  statika: 'Statika', stk: 'Statika', 'mekanika teknik': 'Statika',
  kimia: 'Kimia', kim: 'Kimia', 'kimia dasar': 'Kimia',
  umum: 'Umum', umm: 'Umum',
}
const find = n => MATKUL.find(m => m[0] === n) || ['Umum', 'UMM', '#8B98B1']
const resolveMk = (raw, fallback = 'Umum') => {
  const t = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!t) return fallback
  if (MK_ALIAS[t]) return MK_ALIAS[t]
  const exact = MATKUL.find(([n, k]) => n.toLowerCase() === t || k.toLowerCase() === t)
  return exact ? exact[0] : fallback
}
const Badge = ({ mk }) => { const [, k, c] = find(mk); return <span className="badge" style={{ background: c + '1f', borderColor: c + '55' }}><i style={{ background: c }} />{k}</span> }
const Pilih = ({ value, onChange, label = 'Mata kuliah' }) => <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{[...MATKUL.map(m => m[0]), 'Umum'].map(n => <option key={n}>{n}</option>)}</select>
const Chips = ({ value, onChange }) => <div className="gulir"><div>{[0, 1].map(k => <div key={k} aria-hidden={k === 1}>{['Semua', ...MATKUL.map(m => m[0]), 'Umum'].map(n => <button key={n} tabIndex={k ? -1 : 0} aria-pressed={value === n} onClick={() => onChange(n)} style={{ '--c': find(n)[2] }}>{n}</button>)}</div>)}</div></div>
const cocok = (f, mk) => f === 'Semua' || find(mk)[0] === f

const AksiMatkul = ({ mk, cards, tasks, onKartu, onTugas, compact = false }) => {
  const jmlKartu = cards.filter(x => cocok(mk, x.mk) && x.due <= day()).length
  const jmlTugas = tasks.filter(t => cocok(mk, t.mk)).length
  return <div className={'matkul-kanan' + (compact ? ' ringkas' : '')}>
    <button type="button" className={'mk-box kartu' + (jmlKartu === 0 ? ' kosong' : '')} aria-label={`Lihat ${jmlKartu} kartu jatuh tempo ${mk}`} onClick={() => onKartu(mk)}>
      <b>{jmlKartu}</b><span>Kartu</span>
    </button>
    <button type="button" className={'mk-box tugas' + (jmlTugas === 0 ? ' kosong' : '')} aria-label={`Lihat ${jmlTugas} tugas ${mk}`} onClick={() => onTugas(mk)}>
      <b>{jmlTugas}</b><span>Tugas</span>
    </button>
  </div>
}

/* ---------- bank soal 7 mata kuliah ---------- */
const BANK = [
  ['Fisika', 'Manakah yang merupakan besaran skalar?', ['Usaha', 'Gaya', 'Perpindahan'], 'Usaha dan energi adalah skalar; gaya dan perpindahan adalah vektor.'],
  ['Fisika', 'Resultan gaya 6 N dan 8 N yang saling tegak lurus?', ['10 N', '14 N', '2 N'], '√(6² + 8²) = √100 = 10 N, bukan dijumlah biasa.'],
  ['Fisika', 'Dua gaya 10 N mengapit sudut 60°. Besar resultannya?', ['10√3 N', '20 N', '10 N'], '√(10² + 10² + 2·10·10·cos 60°) = √300 = 10√3 N.'],
  ['Statika', 'Jumlah reaksi pada tumpuan jepit bidang 2D?', ['3 (H, V, M)', '2 (H, V)', '1 (V saja)'], 'Tumpuan jepit menahan gaya horizontal, vertikal, dan momen.'],
  ['Statika', 'Momen maksimum balok sederhana bentang L dengan beban merata q?', ['qL²/8', 'qL²/2', 'qL/4'], 'Terjadi di tengah bentang (x = L/2): M = qL²/8.'],
  ['Statika', 'Momen maksimum balok sederhana bentang L dengan beban P di tengah?', ['PL/4', 'PL/8', 'PL/2'], 'Reaksi P/2 dikali lengan L/2 menghasilkan PL/4.'],
  ['MTK 1', 'Turunan pertama dari f(x) = 3x² + 5x − 7 adalah?', ['6x + 5', '3x + 5', '6x² + 5'], 'Aturan pangkat: d/dx(xⁿ) = n·xⁿ⁻¹.'],
  ['MTK 1', 'Hasil integral tak tentu ∫ 4x³ dx adalah?', ['x⁴ + C', '12x² + C', '4x⁴ + C'], '∫ 4x³ dx = 4·(x⁴/4) + C = x⁴ + C.'],
  ['MTK 1', 'Nilai limit lim(x→0) (sin x) / x adalah?', ['1', '0', 'Tak terhingga'], 'Limit trigonometri dasar: lim(x→0) sin(x)/x = 1.'],
  ['Kimia', 'Jenis ikatan pada NaCl yang terbentuk dari serah terima elektron?', ['Ikatan ion', 'Ikatan kovalen', 'Ikatan hidrogen'], 'Logam (Na) melepas elektron ke nonlogam (Cl) membentuk ikatan ion.'],
  ['Kimia', 'Larutan dengan pH = 3 pada suhu 25 °C bersifat?', ['Asam', 'Basa', 'Netral'], 'Pada 25 °C: pH < 7 asam, pH = 7 netral, pH > 7 basa.'],
  ['Kimia', 'Rumus jumlah mol (n) dari massa zat (m) dan massa molar (Mr)?', ['n = m / Mr', 'n = m × Mr', 'n = Mr / m'], 'Mol = massa (gram) dibagi massa molar (g/mol).'],
  ['Ilmu Bumi', 'Urutan proses terbentuknya batuan sedimen yang benar?', ['Pelapukan → erosi → sedimentasi → litifikasi', 'Pendinginan magma → kristalisasi', 'Tekanan & suhu tinggi tanpa melebur'], 'Batuan sedimen berasal dari rombakan batuan yang mengendap lalu membatu.'],
  ['Ilmu Bumi', 'Lapisan Bumi paling luar yang padat tempat lempeng tektonik berada?', ['Litosfer', 'Astenosfer', 'Inti luar'], 'Litosfer mencakup kerak Bumi dan bagian teratas mantel.'],
  ['Ilmu Bumi', 'Skala yang umum dipakai untuk kekuatan gempa berdasarkan energi?', ['Magnitudo momen (Mw)', 'Skala Mohs', 'Skala Beaufort'], 'Mw mengukur energi gempa; Mohs untuk kekerasan mineral, Beaufort untuk angin.'],
  ['Menggambar Bangunan', 'Garis sumbu (center line) pada gambar teknik umumnya digambar?', ['Garis tipis setrip-titik', 'Garis tebal penuh', 'Garis tipis putus-putus'], 'Setrip-titik tipis menandai sumbu simetri atau as kolom/dinding.'],
  ['Menggambar Bangunan', 'Panjang asli dinding 6 m pada skala 1:100 digambar sepanjang?', ['6 cm', '60 cm', '0,6 cm'], '6 m = 600 cm; dibagi 100 menjadi 6 cm.'],
  ['Menggambar Bangunan', 'Urutan standar ukuran kertas seri A dari besar ke kecil?', ['A1 → A2 → A3 → A4', 'A4 → A3 → A2 → A1', 'A3 → A1 → A4 → A2'], 'Semakin besar angkanya, luas kertas dibagi dua (A1 = 2×A2).'],
  ['Kemanusiaan dan Keimanan', 'Dua peran utama manusia dalam pandangan Islam adalah?', ['Abdullah dan khalifah', 'Penguasa dan penakluk alam', 'Konsumen dan pekerja semata'], 'Abdullah (hamba yang beribadah) dan khalifah (pemakmur & penjaga amanah di Bumi).'],
  ['Kemanusiaan dan Keimanan', 'Salah satu etika profesi insinyur sipil dalam pembangunan adalah?', ['Menjaga keselamatan, kejujuran mutu, dan kelestarian', 'Mengurangi spesifikasi demi laba pribadi', 'Mengabaikan dampak lingkungan sekitar'], 'Amanah keilmuan menuntut mutu struktur yang aman dan bertanggung jawab.'],
  ['Kemanusiaan dan Keimanan', 'Nilai fitrah dalam bermasyarakat menuntut manusia untuk?', ['Berbuat adil dan memberi manfaat bagi sesama', 'Mengutamakan kepentingan pribadi tanpa batas', 'Menutup diri dari lingkungan sosial'], 'Prinsip kemanusiaan menekankan keadilan, tolong-menolong, dan kemaslahatan.'],
].map(([mk, q, o, e]) => ({ mk, q, o, a: o[0], e }))
const shuffle = a => [...a].sort(() => Math.random() - 0.5)

function Quiz({ cards, onDone, onWarmupPoint, onFinishWarmup, onSaveCard, warmupXpToday }) {
  const buildList = mkFilter => {
    const bankFiltered = BANK.filter(b => cocok(mkFilter, b.mk))
    const cardFiltered = cards.filter(c => cocok(mkFilter, c.mk)).map(c => ({ mk: find(c.mk)[0], q: c.q, a: c.a, e: c.a, open: true }))
    const pool = [...bankFiltered, ...cardFiltered]
    return shuffle(pool).slice(0, 5).map(x => ({ ...x, o: x.open ? [] : shuffle(x.o) }))
  }
  const [mkF, setMkF] = useState('Semua')
  const [list, setList] = useState(() => buildList('Semua'))
  const [i, setI] = useState(0), [pick, setPick] = useState(null)
  const [savedMap, setSavedMap] = useState({})
  const [startXp] = useState(warmupXpToday)
  const [sessionXp, setSessionXp] = useState(0)
  const x = list[i]
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onDone() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onDone])
  const changeMk = val => {
    setMkF(val); setList(buildList(val)); setI(0); setPick(null)
  }
  const grantXp = () => {
    const avail = Math.max(0, 100 - startXp - sessionXp)
    const amt = Math.min(10, avail)
    if (amt > 0) { setSessionXp(s => s + amt); onWarmupPoint(amt) }
  }
  const answer = v => { setPick(v); if (v === x.a) grantXp() }
  const next = () => {
    setPick(null)
    if (i + 1 < list.length) setI(i + 1)
    else { onFinishWarmup(); onDone() }
  }
  const alreadyCard = x ? (x.open || cards.some(c => normQ(c.q) === normQ(x.q))) : false
  const isWrong = x && pick !== null && !x.open && pick !== x.a
  const isOpenMissed = x && x.open && pick === 'open'
  const showSaveBtn = x && !alreadyCard && !savedMap[normQ(x.q)] && isWrong
  const simpan = () => {
    if (!x) return
    const res = onSaveCard({ q: x.q, a: x.a, hint: x.e, mk: x.mk })
    setSavedMap(old => ({ ...old, [normQ(x.q)]: res }))
  }
  const sisaCap = Math.max(0, 100 - startXp - sessionXp)
  return <div className="gate" role="dialog" aria-modal="true" aria-label="Daily Warmup"><div className="sheet">
    <div className="quiz-top">
      <div><h1>Daily Warmup</h1><small>XP Warmup hari ini: {startXp + sessionXp}/100{sisaCap === 0 ? ' (batas tercapai)' : ''}</small></div>
      <select aria-label="Filter mata kuliah kuis" value={mkF} onChange={e => changeMk(e.target.value)}>
        <option value="Semua">Semua matkul</option>
        {MATKUL.map(([n]) => <option key={n}>{n}</option>)}
      </select>
    </div>
    {!x ? <p>Belum ada soal untuk filter ini.</p> : <>
      <div className="quiz-meta"><Badge mk={x.mk} /><span>Soal {i + 1} dari {list.length}</span></div>
      <h2>{x.q}</h2>
      {x.open
        ? pick === null ? <button onClick={() => setPick('open')}>Lihat jawaban</button> : null
        : x.o.map(o => <button key={o} disabled={pick !== null} onClick={() => answer(o)}
            className={'opt ' + (pick && o === x.a ? 'right' : pick === o ? 'wrong' : '')}>{o}</button>)}
      {pick !== null && <div className="quiz-feedback">
        <p>{x.e}</p>
        {showSaveBtn && <button type="button" className="btn-save-card" onClick={simpan}>+ Simpan ke Kartu</button>}
        {savedMap[normQ(x.q)] && <p className="save-status">✓ {savedMap[normQ(x.q)] === 'exists' ? 'Sudah ada di Kartu' : 'Tersimpan di Kartu (jatuh tempo hari ini)'}</p>}
        {!showSaveBtn && isWrong && !savedMap[normQ(x.q)] && <p className="save-status">Soal ini sudah ada di Kartu.</p>}
        {x.open
          ? <div className="quiz-actions"><button onClick={next}>Belum ingat +0</button><button onClick={() => { grantXp(); next() }}>Ingat {sisaCap > 0 ? `+${Math.min(10, sisaCap)}` : '+0'}</button></div>
          : <div className="quiz-actions"><button onClick={next}>{i + 1 < list.length ? 'Soal berikutnya' : 'Selesai'}</button></div>}
        {isOpenMissed && <small>Kartu dari koleksimu tetap masuk ulangan sesuai jadwal kotak Kartu.</small>}
      </div>}
    </>}
    <button className="link" onClick={onDone}>Tutup</button>
  </div></div>
}

/* ---------- materi PDF ---------- */
function Materi({ f, setF, docs, loadDocs, docErr, cards, tasks, onKartu, onTugas }) {
  const [q, setQ] = useState(''), [msg, setMsg] = useState('')
  const [mk, setMk] = useState(f === 'Semua' ? 'Fisika' : f), [topik, setTopik] = useState(''), [view, setView] = useState(null)
  const blob = useRef(null)
  const lepas = () => { if (blob.current) URL.revokeObjectURL(blob.current); blob.current = null }
  useEffect(() => lepas, [])
  useEffect(() => { if (f !== 'Semua') setMk(f) }, [f])
  const upload = async e => {
    const files = [...e.target.files]; e.target.value = ''
    for (const file of files) try {
      setMsg('Membaca ' + file.name + '…')
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, pages = []
      for (let p = 1; p <= pdf.numPages; p++) {
        const c = await (await pdf.getPage(p)).getTextContent()
        pages.push(c.items.map(t => t.str).join(' ').replace(/\s+/g, ' '))
      }
      await db('readwrite', s => s.put({ id: uid(), name: file.name, mk, topik: topik.trim() || 'Lainnya', pages, file }))
      setMsg(file.name + ' tersimpan.')
    } catch { setMsg(file.name + ' gagal dibaca. Pastikan PDF tidak rusak atau terkunci.') }
    loadDocs().catch(() => setMsg('Penyimpanan browser tidak bisa dibuka.'))
  }
  const open = (d, p = 1) => {
    lepas(); blob.current = URL.createObjectURL(d.file)
    setView({ id: d.id, url: blob.current + '#page=' + p, name: d.name, p, key: d.id + p })
  }
  const term = q.trim().toLowerCase()
  const hits = []
  if (term) for (const d of docs.filter(d => cocok(f, d.mk))) d.pages.forEach((t, i) => {
    const low = t.toLowerCase()
    for (let k = low.indexOf(term); k >= 0; k = low.indexOf(term, k + term.length))
      hits.push({ d, p: i + 1, k, a: t.slice(Math.max(0, k - 60), k), m: t.slice(k, k + term.length), b: t.slice(k + term.length, k + term.length + 80) })
  })
  const order = d => { const i = MATKUL.findIndex(m => m[0] === d); return i < 0 ? 9 : i }
  const groups = [...new Set(docs.filter(d => cocok(f, d.mk)).map(d => find(d.mk)[0]))].sort((a, b) => order(a) - order(b))
  const statusMsg = msg || (docErr ? 'Penyimpanan browser tidak bisa dibuka.' : '')
  return <>
    <input className="search" placeholder="Cari di semua PDF, misalnya: momen inersia" value={q} onChange={e => setQ(e.target.value)} />
    <Chips value={f} onChange={setF} />
    {term && <section><h2>{hits.length} kemunculan ditemukan{hits.length > 80 ? ', 80 pertama ditampilkan' : ''}</h2>
      <div className="materi-list">{hits.slice(0, 80).map(h => <div className="materi-item" style={{ '--c': find(h.d.mk)[2] }} key={h.d.id + h.p + '-' + h.k}>
        <button className="row" onClick={() => open(h.d, h.p)}>
          <b>{h.d.name}, hlm. {h.p}</b><span>…{h.a}<mark>{h.m}</mark>{h.b}…</span></button></div>)}</div></section>}
    {view && <section><h2>{view.name}</h2>
      <a href={view.url} target="_blank" rel="noreferrer">Buka di tab baru (halaman {view.p})</a>
      <iframe key={view.key} src={view.url} title={view.name} /></section>}
    <section><h2>Tambah materi</h2>
      <Pilih value={mk} onChange={setMk} />
      <input placeholder="Pertemuan / topik" value={topik} onChange={e => setTopik(e.target.value)} />
      <input type="file" accept="application/pdf" multiple onChange={upload} />{statusMsg && <p>{statusMsg}</p>}</section>
    {!docs.length && <section><p>Belum ada materi. Isi mata kuliah, lalu pilih PDF pertamamu.</p></section>}
    {docs.length > 0 && !groups.length && <section><p>Belum ada PDF untuk <b>{f}</b>. Pilih mata kuliah lain atau tambah PDF di atas.</p></section>}
    {groups.map(g => {
      const list = docs.filter(d => cocok(g, d.mk)).sort((a, b) => a.topik.localeCompare(b.topik, 'id', { numeric: true }))
      return <section className="gudang-group" key={g}>
        <div className="gudang-head">
          <div>
            <h2><Badge mk={g} /> {g}</h2>
            <small>{list.length} file PDF tersimpan</small>
          </div>
          <AksiMatkul mk={g} cards={cards} tasks={tasks} onKartu={onKartu} onTugas={onTugas} compact />
        </div>
        <div className="materi-list">{list.map(d =>
          <div className="materi-item" style={{ '--c': find(g)[2] }} key={d.id}>
            <button className="row" onClick={() => open(d)}><b>{d.topik}</b><span>{d.name} ({d.pages.length} hlm.)</span></button>
            <button className="link" onClick={async () => { if (confirm('Hapus ' + d.name + '?')) { await db('readwrite', s => s.delete(d.id)); if (view?.id === d.id) { lepas(); setView(null) } loadDocs().catch(() => setMsg('Penyimpanan browser tidak bisa dibuka.')) } }}>Hapus</button>
          </div>)}</div>
      </section>
    })}
  </>
}

/* ---------- jadwal & kalender ---------- */
function ics(t) {
  const d = t.date.replaceAll('-', '')
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RuangSipil//ID', 'BEGIN:VEVENT', 'UID:' + t.id + '@ruangsipil',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + d, 'SUMMARY:[' + find(t.mk)[1] + '] ' + t.name,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + t.name, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' })); a.download = 'pengingat.ics'; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function Jadwal({ tasks, setTasks, f, setF }) {
  const [name, setName] = useState(''), [date, setDate] = useState(''), [mk, setMk] = useState(f === 'Semua' ? 'Umum' : f)
  useEffect(() => { if (f !== 'Semua') setMk(f) }, [f])
  const add = () => { if (name && date) { setTasks([...tasks, { id: Date.now(), name, date, mk }]); setName(''); window.Notification?.requestPermission() } }
  const list = [...tasks].filter(t => cocok(f, t.mk)).sort((a, b) => a.date.localeCompare(b.date))
  return <><Chips value={f} onChange={setF} /><section><h2>Tugas dan ujian</h2>
    <input placeholder="Contoh: UTS Mekanika Tanah" value={name} onChange={e => setName(e.target.value)} />
    <input type="date" value={date} onChange={e => setDate(e.target.value)} />
    <Pilih value={mk} onChange={setMk} />
    <button onClick={add}>Tambah pengingat</button>
    {!list.length && <p>{f === 'Semua' ? 'Belum ada tugas atau ujian.' : `Tidak ada tugas untuk ${f}.`}</p>}
    {list.map(t => { const n = daysLeft(t.date); return <div className="line" key={t.id}>
      <div className={'row ' + (n <= 3 ? 'urgent' : '')}><b><Badge mk={t.mk} /> {t.name}</b><span>{t.date}, {n < 0 ? 'sudah lewat' : n === 0 ? 'hari ini' : n + ' hari lagi'}</span></div>
      <button className="link" onClick={() => ics(t)}>Ke kalender</button>
      <button className="link" onClick={() => setTasks(tasks.filter(x => x.id !== t.id))}>Selesai</button></div> })}
  </section></>
}

/* ---------- parser import/export kartu massal ---------- */
function detectDelim(line) {
  const cands = [',', ';', '\t', '|']
  const count = d => { let q = false, n = 0; for (const ch of line) { if (ch === '"') q = !q; else if (!q && ch === d) n++ } return n }
  return cands.sort((a, b) => count(b) - count(a))[0]
}
function parseDelim(text, delim) {
  const rows = []; let row = [], cell = '', q = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], nx = s[i + 1]
    if (q) {
      if (ch === '"' && nx === '"') { cell += '"'; i++ }
      else if (ch === '"') q = false
      else cell += ch
    } else {
      if (ch === '"') q = true
      else if (ch === delim) { row.push(cell); cell = '' }
      else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && nx === '\n') i++
        row.push(cell); cell = ''
        if (row.some(x => x.trim())) rows.push(row)
        row = []
      } else cell += ch
    }
  }
  row.push(cell)
  if (row.some(x => x.trim())) rows.push(row)
  return rows
}
function parseBulkCards(raw, defaultMk) {
  const txt = String(raw || '').trim()
  if (!txt) return []
  if (txt.startsWith('[') || txt.startsWith('{')) {
    const parsed = JSON.parse(txt)
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.cards) ? parsed.cards : []
    return arr.map(x => ({
      q: String(x?.q ?? x?.pertanyaan ?? x?.question ?? '').trim(),
      a: String(x?.a ?? x?.jawaban ?? x?.answer ?? '').trim(),
      hint: String(x?.hint ?? x?.analogi ?? '').trim(),
      mk: resolveMk(x?.mk ?? x?.matkul ?? x?.course, defaultMk),
    })).filter(x => x.q && x.a)
  }
  const firstLine = txt.split(/\r?\n/).find(l => l.trim()) || ''
  const rows = parseDelim(txt, detectDelim(firstLine))
  if (!rows.length) return []
  const h0 = String(rows[0][0] || '').trim().toLowerCase()
  const start = ['q', 'pertanyaan', 'question', 'soal'].includes(h0) ? 1 : 0
  return rows.slice(start).map(r => ({
    q: String(r[0] || '').trim(),
    a: String(r[1] || '').trim(),
    hint: String(r[2] || '').trim(),
    mk: resolveMk(r[3], defaultMk),
  })).filter(x => x.q && x.a)
}
const csvCell = v => `"${String(v ?? '').replaceAll('"', '""')}"`
const AI_PROMPT_KARTU = `Buatkan 20 flashcard dari materi kuliah berikut dalam format CSV murni (tanpa penjelasan tambahan, tanpa markdown). Gunakan header:\npertanyaan,jawaban,hint,matkul\nGunakan kode matkul salah satu: IBM, FIS, MTK, MGB, KDK, STK, KIM.\nBungkus kolom dengan tanda kutip jika mengandung koma.`

/* ---------- kartu & spaced repetition ---------- */
function Kartu({ cards, setCards, onPoint, onReview, f, setF, todayCards }) {
  const [q, setQ] = useState(''), [a, setA] = useState(''), [hint, setHint] = useState(''), [mk, setMk] = useState(f === 'Semua' ? 'Fisika' : f)
  const [show, setShow] = useState(0), [edit, setEdit] = useState(null), form = useRef(null)
  const [bulk, setBulk] = useState(''), [bulkMk, setBulkMk] = useState(f === 'Semua' ? 'Fisika' : f), [bulkMsg, setBulkMsg] = useState('')
  const [kelolaMode, setKelolaMode] = useState('semua')
  useEffect(() => { setShow(0); if (f !== 'Semua') { setMk(f); setBulkMk(f) } }, [f])
  const kosong = () => { setQ(''); setA(''); setHint(''); setEdit(null) }
  const simpan = () => {
    const isi = { q: q.trim(), a: a.trim(), hint: hint.trim(), mk }
    if (!isi.q || !isi.a) return
    setCards(old => edit
      ? old.map(x => x.id === edit ? { ...x, ...isi } : x)
      : [...old, { id: uid(), ...isi, box: 0, due: day(), lapses: 0 }])
    kosong()
  }
  const due = cards.filter(c => c.due <= day() && cocok(f, c.mk)), c = due[0]
  const grade = (g, xp) => {
    const box = [0, Math.max(1, c.box), Math.min(c.box + 1, 5), Math.min(c.box + 2, 5)][g], d = new Date()
    d.setDate(d.getDate() + (g === 0 ? 0 : g === 1 ? 1 : [0, 1, 3, 7, 14, 30][box]))
    const lapses = (c.lapses || 0) + (g <= 1 ? 1 : 0)
    setCards(old => [...old.filter(x => x.id !== c.id), { ...c, box, due: day(d), lapses }])
    setShow(0); onPoint(xp); onReview()
  }
  const importBulk = (rawText) => {
    try {
      const parsed = parseBulkCards(rawText, bulkMk)
      if (!parsed.length) { setBulkMsg('Tidak ada kartu valid yang terbaca. Cek format CSV atau JSON.'); return }
      const seen = new Set(cards.map(x => normQ(x.q)))
      const added = []
      let dup = 0
      for (const item of parsed) {
        const k = normQ(item.q)
        if (seen.has(k)) { dup++; continue }
        seen.add(k)
        added.push({ id: uid(), ...item, box: 0, due: day(), lapses: 0 })
      }
      if (added.length) setCards(old => [...old, ...added])
      setBulkMsg(`${added.length} kartu ditambahkan${dup ? `, ${dup} duplikat dilewati` : ''}.`)
      if (added.length) setBulk('')
    } catch { setBulkMsg('Format JSON/CSV tidak valid. Pastikan tanda kutip atau kurung sesuai.') }
  }
  const uploadBulk = async e => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    importBulk(await file.text())
  }
  const downloadFile = (content, name, type) => {
    const el = document.createElement('a')
    el.href = URL.createObjectURL(new Blob([content], { type })); el.download = name; el.click()
    setTimeout(() => URL.revokeObjectURL(el.href), 1000)
  }
  const exportCsv = () => {
    const rows = ['pertanyaan,jawaban,hint,matkul', ...cards.filter(x => cocok(f, x.mk)).map(x =>
      [csvCell(x.q), csvCell(x.a), csvCell(x.hint || ''), csvCell(find(x.mk)[1])].join(','))]
    downloadFile(rows.join('\r\n'), `ruang-sipil-kartu-${day()}.csv`, 'text/csv;charset=utf-8')
  }
  const exportJson = () => {
    const clean = cards.filter(x => cocok(f, x.mk)).map(({ q: qq, a: aa, hint: hh, mk: mm }) => ({ q: qq, a: aa, hint: hh || '', mk: mm || 'Umum' }))
    downloadFile(JSON.stringify(clean, null, 2), `ruang-sipil-kartu-${day()}.json`, 'application/json')
  }
  const copyPrompt = async () => {
    try { await navigator.clipboard.writeText(AI_PROMPT_KARTU); setBulkMsg('Prompt AI tersalin — tinggal tempel bersama materimu.') }
    catch { setBulkMsg('Gagal menyalin otomatis. Gunakan kotak teks manual.') }
  }
  const byCourse = cards.filter(x => cocok(f, x.mk))
  const weakList = byCourse.filter(x => (x.lapses || 0) > 0)
  const managed = byCourse
    .filter(x => kelolaMode === 'lemah' ? (x.lapses || 0) > 0 : kelolaMode === 'awal' ? (x.box || 0) <= 1 : true)
    .sort((x, y) => (y.lapses || 0) - (x.lapses || 0) || (x.box || 0) - (y.box || 0))
  const weakByMk = MATKUL.map(([n]) => [n, cards.filter(x => find(x.mk)[0] === n && (x.lapses || 0) > 0).length]).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])
  return <><Chips value={f} onChange={v => { setF(v); setShow(0) }} />
    <section>
      <div className="gudang-head">
        <div><h2>Ulangan hari ini: {due.length} kartu</h2><small>Target streak: {Math.min(5, todayCards)}/5 kartu dinilai hari ini {todayCards >= 5 ? '✓' : ''}</small></div>
      </div>
      {c ? <div className="flash" key={c.id}><div className="quiz-meta"><Badge mk={c.mk} /><small>Box {c.box || 0}/5{(c.lapses || 0) > 0 ? ` · ${c.lapses}× ulang/ragu` : ''}</small></div><h3>{c.q}</h3>
        {show === 1 && <p>Hint: {c.hint || 'Belum ada hint untuk kartu ini.'}</p>}
        {show === 2 ? <><p>{c.a}</p>{[['Ulang', 0], ['Ragu', 2], ['Paham', 5], ['Hafal', 10]].map(([t, xp], g) => <button key={t} onClick={() => grade(g, xp)}>{t} +{xp}</button>)}</>
          : <><button onClick={() => setShow(1)}>Lihat hint</button><button onClick={() => setShow(2)}>Lihat jawaban</button></>}</div>
        : <p>Tidak ada kartu yang jatuh tempo{f !== 'Semua' ? ` untuk ${f}` : ''}.</p>}
    </section>
    {weakByMk.length > 0 && <section className="weak-sec"><h3>Mata kuliah yang perlu perhatian</h3>
      <div className="weak-pills">{weakByMk.map(([n, cnt]) => <button key={n} type="button" className="weak-pill" style={{ '--c': find(n)[2] }} onClick={() => { setF(n); setKelolaMode('lemah') }}>
        <Badge mk={n} /> <b>{cnt} kartu rawan</b></button>)}</div></section>}
    <section ref={form}><h2>{edit ? 'Edit kartu' : 'Buat kartu'}</h2><Pilih value={mk} onChange={setMk} />
      <input placeholder="Pertanyaan" value={q} onChange={e => setQ(e.target.value)} />
      <input placeholder="Hint / analogi (opsional)" value={hint} onChange={e => setHint(e.target.value)} />
      <input placeholder="Jawaban" value={a} onChange={e => setA(e.target.value)} />
      <button onClick={simpan}>{edit ? 'Simpan perubahan' : 'Simpan kartu'}</button>{edit && <button onClick={kosong}>Batal</button>}</section>
    <section><details><summary>Import / Export kartu massal (CSV &amp; JSON)</summary>
      <div className="import-box">
        <p><small>Format CSV/TSV: <code>pertanyaan,jawaban,hint,matkul</code> (mendukung pemisah <code>,</code> <code>;</code> <code>Tab</code> <code>|</code>). Atau JSON array <code>{`[{"q":"...","a":"...","hint":"...","mk":"FIS"}]`}</code>.</small></p>
        <Pilih label="Matkul bawaan bila kolom kosong" value={bulkMk} onChange={setBulkMk} />
        <textarea rows="5" placeholder={`"Apa rumus momen maksimum beban merata?","qL²/8","Di tengah bentang","STK"\n"Ikatan pada NaCl?","Ikatan ion","Serah terima elektron","KIM"`} value={bulk} onChange={e => setBulk(e.target.value)} />
        <div className="preset-row">
          <button type="button" onClick={() => importBulk(bulk)}>Import dari teks</button>
          <button type="button" className="matkul-reset" onClick={copyPrompt}>Salin prompt AI</button>
          <button type="button" className="matkul-reset" onClick={exportCsv}>Export CSV</button>
          <button type="button" className="matkul-reset" onClick={exportJson}>Export JSON</button>
        </div>
        <label>Atau pilih file .csv / .txt / .json<input type="file" accept=".csv,.txt,.json" onChange={uploadBulk} /></label>
        {bulkMsg && <p role="status"><b>{bulkMsg}</b></p>}
      </div></details></section>
    <section><details><summary>Kelola kartu tersimpan ({byCourse.length})</summary>
      <div className="filter">{[['semua', `Semua (${byCourse.length})`], ['lemah', `Perlu dilatih (${weakList.length})`], ['awal', 'Box 0–1']].map(([k, label]) =>
        <button key={k} type="button" aria-pressed={kelolaMode === k} onClick={() => setKelolaMode(k)}>{label}</button>)}</div>
      {!managed.length && <p>Belum ada kartu di filter ini.</p>}
      {managed.map(x => <div className="line" key={x.id}><div className="row"><b><Badge mk={x.mk} /> {x.q}</b><span>{x.a} · <small>Box {x.box || 0}/5{(x.lapses || 0) > 0 ? ` · ${x.lapses}× ulang/ragu` : ''}</small></span></div>
        <button className="link" onClick={() => { setEdit(x.id); setQ(x.q); setA(x.a); setHint(x.hint || ''); setMk(x.mk || 'Umum'); form.current?.scrollIntoView({ behavior: 'smooth' }) }}>Edit</button>
        <button className="link" onClick={() => { if (confirm('Hapus kartu ini?')) { setCards(cards.filter(y => y.id !== x.id)); if (edit === x.id) kosong() } }}>Hapus</button></div>)}
    </details></section></>
}

/* ---------- lab balok & vektor ---------- */
function calcSimple(L, P, a, w) {
  const Ra = P * (L - a) / L + w * L / 2
  const Rb = P + w * L - Ra
  const V = (x, after = true) => Ra - w * x - ((x > a || (after && x === a)) ? P : 0)
  const M = x => Ra * x - w * x * x / 2 - (x > a ? P * (x - a) : 0)
  let xMax = null
  if (w > 0) {
    const vL = Ra - w * a
    const vR = Ra - w * a - P
    if (vL <= 0) xMax = Math.max(0, Math.min(L, Ra / w))
    else if (P > 0 && vR <= 0) xMax = a
    else xMax = Math.max(a, Math.min(L, (Ra - P) / w))
  } else if (P > 0 && a > 0 && a < L) {
    xMax = a
  }
  return { Ra, Rb, Ma: 0, V, M, xMax, mMax: xMax !== null ? M(xMax) : 0 }
}
function calcCantilever(L, P, a, w) {
  const Ra = P + w * L
  const Ma = -(P * a + w * L * L / 2)
  const V = (x, after = true) => Ra - w * x - ((x > a || (after && x === a)) ? P : 0)
  const M = x => -(w * Math.pow(L - x, 2) / 2) - (x < a ? P * (a - x) : 0)
  return { Ra, Rb: 0, Ma, V, M, xMax: 0, mMax: Ma }
}

function Balok() {
  const [tipe, setTipe] = useState('simple')
  const [L, setL] = useState(6), [P, setP] = useState(20), [a, setAa] = useState(3), [w, setW] = useState(5)
  const ubahL = v => { setL(v); setAa(old => Math.min(old, v)) }
  const { Ra, Rb, Ma, V, M, xMax, mMax } = tipe === 'simple' ? calcSimple(L, P, a, w) : calcCantilever(L, P, a, w)
  const X1 = 60, X2 = 540, W = X2 - X1
  const mx = x => X1 + (x / L) * W

  const rawX = [...Array.from({ length: 101 }, (_, i) => i * L / 100), ...(P > 0 ? [a] : []), ...(xMax !== null ? [xMax] : [])]
  const uniqX = [...new Set(rawX.filter(x => x >= 0 && x <= L))].sort((m, n) => m - n)
  const samples = []
  for (const x of uniqX) {
    if (P > 0 && Math.abs(x - a) < 1e-9) {
      if (x > 0) samples.push([x, V(x, false), M(x)])
      samples.push([x, V(x, true), M(x)])
    } else if (x === 0) samples.push([0, V(0, true), M(0)])
    else if (x === L) samples.push([L, V(L, false), M(L)])
    else samples.push([x, V(x, true), M(x)])
  }

  const tanda = v => (v > 0.005 ? '+' : v < -0.005 ? '−' : '') + Math.abs(v).toFixed(2)
  const qCount = Math.max(4, Math.min(12, Math.round(L * 1.5)))
  const qStep = W / qCount
  const px = mx(a)
  const showXMax = tipe === 'simple' && xMax !== null && Math.abs(mMax) > 0.01

  const renderSchema = () => <svg className="balok-svg" viewBox="0 0 600 138" aria-label="Skema balok dan beban">
    {tipe === 'cantilever' && <g>
      <rect x={X1 - 16} y="42" width="16" height="68" fill="currentColor" opacity="0.22" />
      <line x1={X1} y1="36" x2={X1} y2="116" stroke="currentColor" strokeWidth="3.5" />
      {[44, 58, 72, 86, 100].map(y => <line key={y} x1={X1 - 14} y1={y + 8} x2={X1} y2={y - 4} stroke="currentColor" strokeWidth="1.5" opacity="0.6" />)}
    </g>}
    {w > 0 && <g stroke="#38BDF8" fill="#38BDF8">
      <line x1={X1} y1="54" x2={X2} y2="54" strokeWidth="2" />
      {Array.from({ length: qCount + 1 }, (_, i) => X1 + i * qStep).map((gx, i) => <g key={i}>
        <line x1={gx} y1="54" x2={gx} y2="75" strokeWidth="1.6" />
        <polygon points={`${gx},79 ${gx - 3.5},72 ${gx + 3.5},72`} />
      </g>)}
      <text x={(X1 + X2) / 2} y="46" textAnchor="middle" stroke="none" fontSize="11" fontWeight="700">q = {w} kN/m</text>
    </g>}
    {P > 0 && <g stroke="#FB923C" fill="#FB923C">
      <line x1={px} y1="20" x2={px} y2="72" strokeWidth="3.2" />
      <polygon points={`${px},78 ${px - 6},67 ${px + 6},67`} />
      <text x={Math.min(555, Math.max(45, px))} y="14" textAnchor="middle" stroke="none" fontSize="12" fontWeight="800">P = {P} kN</text>
    </g>}
    <rect x={X1} y="79" width={W} height="8" rx="2" fill="currentColor" opacity="0.88" />
    {tipe === 'simple' && <g stroke="currentColor" fill="none" strokeWidth="2">
      <polygon points={`${X1},87 ${X1 - 10},104 ${X1 + 10},104`} fill="var(--card)" />
      <polygon points={`${X2},87 ${X2 - 10},100 ${X2 + 10},100`} fill="var(--card)" />
      <circle cx={X2 - 5} cy="103" r="3" /><circle cx={X2 + 5} cy="103" r="3" />
    </g>}
    <g fill="#22C55E" fontSize="11" fontWeight="700">
      <text x={X1} y="124" textAnchor="middle">RA {Ra.toFixed(1)} kN</text>
      {tipe === 'simple'
        ? <text x={X2} y="124" textAnchor="middle">RB {Rb.toFixed(1)} kN</text>
        : <text x={X1 - 8} y="30" textAnchor="start" fill="#f5b800">MA {Math.abs(Ma).toFixed(1)} kNm</text>}
    </g>
    <g stroke="currentColor" opacity="0.45" fontSize="10">
      {P > 0 && a > 0 && a < L && <line x1={px} y1="87" x2={px} y2="138" strokeDasharray="3 3" />}
      <text x={X1 + 18} y="136" stroke="none">0 m</text>
      <text x={X2 - 18} y="136" stroke="none">{L} m</text>
      {P > 0 && <text x={px} y="136" textAnchor="middle" stroke="none" fill="#FB923C">a={a} m</text>}
    </g>
  </svg>

  const plot = (idx, down, title, unit, posLabel, negLabel) => {
    const vals = samples.map(s => s[idx]), hi = Math.max(...vals), lo = Math.min(...vals)
    const max = Math.max(Math.abs(hi), Math.abs(lo)) || 1
    const yOf = v => 80 + (down ? 1 : -1) * (v / max) * 58
    const pts = samples.map(s => `${mx(s[0]).toFixed(1)},${yOf(s[idx]).toFixed(1)}`).join(' ')
    return <><h3>{title}: maks {tanda(hi)} {unit}, min {tanda(lo)} {unit}</h3>
      <svg className="balok-svg" viewBox="0 0 600 160">
        {P > 0 && <line x1={px} y1="10" x2={px} y2="150" stroke="#FB923C" strokeDasharray="4 4" opacity="0.45" />}
        {showXMax && <line x1={mx(xMax)} y1="10" x2={mx(xMax)} y2="150" stroke="#22C55E" strokeDasharray="4 4" opacity="0.65" />}
        <line x1={X1} y1="80" x2={X2} y2="80" stroke="currentColor" opacity="0.7" />
        <polygon points={`${X1},80 ${pts} ${X2},80`} fill="#f5b80055" stroke="var(--grafik)" strokeWidth="2.5" strokeLinejoin="round" />
        <text x="12" y="24" fill="currentColor" opacity="0.65" fontSize="10">{down ? negLabel : posLabel}</text>
        <text x="12" y="144" fill="currentColor" opacity="0.65" fontSize="10">{down ? posLabel : negLabel}</text>
        <text x={X1} y="155" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="10">0</text>
        <text x={X2} y="155" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="10">{L} m</text>
        {showXMax && idx === 2 && <text x={Math.min(545, Math.max(55, mx(xMax)))} y="155" textAnchor="middle" fill="#22C55E" fontSize="10" fontWeight="700">M maks @ {xMax.toFixed(2)} m</text>}
      </svg></>
  }
  const slider = (label, v, set, min, max) => <label>{label}: <b>{v}</b><input type="range" min={min} max={max} step="0.5" value={v} onChange={e => set(+e.target.value)} /></label>
  return <section><h2>Lab balok <Badge mk="Statika" /></h2>
    <p>Tebak dulu reaksi dan bentuk diagramnya, lalu buka langkah hitung untuk mengecek.</p>
    <div className="filter">{[['simple', 'Balok sederhana'], ['cantilever', 'Kantilever']].map(([k, t]) =>
      <button key={k} type="button" aria-pressed={tipe === k} onClick={() => { setTipe(k); if (k === 'cantilever' && a === 0) setAa(L) }}>{t}</button>)}</div>
    <div className="preset-row">
      {tipe === 'simple'
        ? [['P di tengah', 6, 20, 3, 0], ['Merata saja', 6, 0, 3, 10], ['Kombinasi P+q', 6, 20, 2, 5]].map(([t, l, p, aa, ww]) =>
            <button key={t} type="button" className="matkul-reset" onClick={() => { setL(l); setP(p); setAa(aa); setW(ww) }}>{t}</button>)
        : [['P di ujung', 4, 15, 4, 0], ['Merata saja', 4, 0, 4, 8], ['Kombinasi P+q', 4, 10, 3, 5]].map(([t, l, p, aa, ww]) =>
            <button key={t} type="button" className="matkul-reset" onClick={() => { setL(l); setP(p); setAa(aa); setW(ww) }}>{t}</button>)}
    </div>
    {renderSchema()}
    <div className="grid">
      {slider('Bentang L (m)', L, ubahL, 2, 12)}
      {slider('Beban terpusat P (kN)', P, setP, 0, 100)}
      {slider('Posisi P dari A (m)', a, setAa, 0, L)}
      {slider('Beban merata q (kN/m)', w, setW, 0, 30)}
    </div>
    {plot(1, false, 'Gaya lintang SFD', 'kN', '+ ke atas', '− ke bawah')}
    {plot(2, true, 'Momen BMD', 'kNm', '+ tarik bawah', '− tarik atas')}
    <details className="step-box"><summary>Tampilkan langkah hitung</summary>
      {tipe === 'simple' ? <div className="rumus">
        <p><b>1. Reaksi tumpuan:</b><br />
          ΣM<sub>B</sub> = 0 → R<sub>A</sub> = ({P}·({L}−{a}) + {w}·{L}²/2) / {L} = <b>{Ra.toFixed(2)} kN</b><br />
          ΣM<sub>A</sub> = 0 → R<sub>B</sub> = ({P}·{a} + {w}·{L}²/2) / {L} = <b>{Rb.toFixed(2)} kN</b><br />
          Cek ΣF<sub>y</sub> = 0 → {Ra.toFixed(2)} + {Rb.toFixed(2)} = {(P + w * L).toFixed(2)} kN ✓</p>
        <p><b>2. Lokasi V = 0 &amp; Momen maksimum:</b><br />
          {xMax === null ? 'Tidak ada momen lentur (beban nol / tepat di tumpuan).'
            : <>x = <b>{xMax.toFixed(2)} m</b> dari A → M<sub>maks</sub> = <b>{tanda(mMax)} kNm</b></>}
        </p>
      </div> : <div className="rumus">
        <p><b>1. Reaksi jepit di A (x = 0):</b><br />
          ΣF<sub>y</sub> = 0 → R<sub>A</sub> = {P} + {w}·{L} = <b>{Ra.toFixed(2)} kN</b><br />
          ΣM<sub>A</sub> = 0 → M<sub>A</sub> = −({P}·{a} + {w}·{L}²/2) = <b>{tanda(Ma)} kNm</b> (tarik serat atas)</p>
        <p><b>2. Momen maksimum absolut:</b><br />
          Terjadi di pangkal jepit <b>x = 0 m</b> dengan |M<sub>maks</sub>| = <b>{Math.abs(Ma).toFixed(2)} kNm</b>.</p>
      </div>}
    </details>
  </section>
}

function Vektor() {
  const [F, setF] = useState([{ m: 3, d: 0 }, { m: 4, d: 90 }]), [snap, setSnap] = useState(true)
  const [para, setPara] = useState(true), [komp, setKomp] = useState(false), [drag, setDrag] = useState(null)
  const set = (i, v) => setF(old => old.map((x, j) => j === i ? { ...x, ...v } : x))
  const xy = ({ m, d }) => [m * Math.cos(d * Math.PI / 180), m * Math.sin(d * Math.PI / 180)]
  const [a, b] = F.map(xy), R = [a[0] + b[0], a[1] + b[1]], r = Math.hypot(...R)
  const diff = Math.abs(F[0].d - F[1].d) % 360, al = diff > 180 ? 360 - diff : diff
  const th = r < 0.005 ? 0 : (Math.atan2(R[1], R[0]) * 180 / Math.PI + 360) % 360
  const P = ([x, y]) => [x * 10, -y * 10]
  const move = e => {
    if (drag === null) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
    const step = snap ? 15 : 1, d = Math.round((Math.atan2(-p.y, p.x) * 180 / Math.PI + 360) / step) * step % 360
    set(drag, { d, m: Math.min(20, Math.round(Math.hypot(p.x, p.y) / 5) / 2) })
  }
  const arrow = (v, color, label) => { if (Math.hypot(...v) < 0.05) return null
    const [x, y] = P(v), t = Math.atan2(y, x)
    return <g stroke={color} fill={color}><line x2={x} y2={y} strokeWidth="4" /><path d={`M${x} ${y}L${x - 13 * Math.cos(t - 0.4)} ${y - 13 * Math.sin(t - 0.4)}L${x - 13 * Math.cos(t + 0.4)} ${y - 13 * Math.sin(t + 0.4)}Z`} /><text x={x + 8} y={y - 8} stroke="none">{label}</text></g> }
  const n = v => v.toFixed(2)
  return <section><h2>Lab vektor <Badge mk="Fisika" /></h2>
    {[['Searah 0°', 5, 5, 0], ['Berlawanan 180°', 10, 6, 180], ['Tegak lurus 90°', 3, 4, 90], ['Sudut 60°', 10, 10, 60], ['Sudut 120°', 8, 8, 120]].map(([t, m, k, d]) => <button key={t} onClick={() => setF([{ m, d: 0 }, { m: k, d }])}>{t}</button>)}
    <div>{[['Snap 15°', snap, setSnap], ['Jajaran genjang', para, setPara], ['Komponen Fx/Fy', komp, setKomp]].map(([t, v, on]) => <button key={t} aria-pressed={v} onClick={() => on(!v)}>{t}</button>)}</div>
    <svg className="kanvas" viewBox="-230 -230 460 460" onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      {Array.from({ length: 41 }, (_, i) => (i - 20) * 10).map(v => <path key={v} d={`M${v} -200V200M-200 ${v}H200`} stroke="currentColor" opacity={v ? 0.1 : 0.7} />)}
      <text x="208" y="4" fill="currentColor">X</text><text x="-4" y="-208" fill="currentColor">Y</text><text x="90" y="16" fill="currentColor" fontSize="11">10 N</text>
      {para && <path d={`M${P(a)}L${P(R)}L${P(b)}`} fill="none" stroke="currentColor" strokeDasharray="5" />}
      {komp && [[a, '#38BDF8'], [b, '#A78BFA']].map(([v, c]) => <path key={c} d={`M0 0H${P(v)[0]}V${P(v)[1]}`} fill="none" stroke={c} strokeDasharray="4" />)}
      {arrow(a, '#38BDF8', 'F1')}{arrow(b, '#A78BFA', 'F2')}{arrow(R, '#F5A623', 'R')}
      {[a, b].map((v, i) => <circle key={i} cx={P(v)[0]} cy={P(v)[1]} r="18" fill="transparent" stroke="currentColor" opacity=".5" onPointerDown={e => { e.currentTarget.ownerSVGElement.setPointerCapture(e.pointerId); setDrag(i) }} />)}
    </svg>
    {F.map((x, i) => <div className="grid" key={i}><label>F{i + 1}: {x.m} N<input type="range" min="0" max="20" step="0.5" value={x.m} onChange={e => set(i, { m: +e.target.value })} /></label>
      <label>Arah: {x.d}°<input type="range" min="0" max="360" step={snap ? 15 : 1} value={x.d} onChange={e => set(i, { d: +e.target.value })} /></label></div>)}
    <div className="rumus"><p>α = {al}°</p><p>R = √({F[0].m}² + {F[1].m}² + 2·{F[0].m}·{F[1].m}·cos {al}°) = <b>{n(r)} N</b></p>
      <p>F1x = {n(a[0])}, F1y = {n(a[1])}<br />F2x = {n(b[0])}, F2y = {n(b[1])}<br />Rx = {n(R[0])}, Ry = {n(R[1])}<br />R = √(Rx² + Ry²) = {n(r)} N, θR = {n(th)}°</p></div>
    {al === 90 && <p className="alert">Sudut siku-siku: cos 90° = 0, pakai Pythagoras, jangan dijumlah biasa.</p>}
    {al === 120 && F[0].m === F[1].m && <p className="alert">cos 120° = −0,5: besar resultan sama dengan gaya asalnya.</p>}
  </section>
}

function Lab() {
  const [sub, setSub] = useState('Balok')
  return <><div className="filter">{['Balok', 'Vektor'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>Lab {t.toLowerCase()}</button>)}</div>{sub === 'Vektor' ? <Vektor /> : <Balok />}</>
}

/* ---------- musik, to-do, saku ---------- */
function Musik() {
  const [on, setOn] = useState(''), [vol, setVol] = useState(0.3), [lagu, setLagu] = useState(null)
  const ref = useRef(null)
  const stop = () => { if (ref.current) { clearInterval(ref.current.timer); ref.current.ctx.close(); ref.current = null } setOn('') }
  useEffect(() => () => { if (ref.current) { clearInterval(ref.current.timer); ref.current.ctx.close() } }, [])
  useEffect(() => () => { if (lagu) URL.revokeObjectURL(lagu) }, [lagu])
  const play = mode => {
    const same = on === mode; stop(); if (same) return
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), out = ctx.createGain()
    out.gain.value = vol; out.connect(ctx.destination)
    let timer
    if (mode === 'Melodi tenang') {
      const note = () => [1, 2].forEach(k => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime
        o.frequency.value = [262, 294, 330, 392, 440, 523][Math.floor(Math.random() * 6)] / k
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 3.5)
        o.connect(g).connect(out); o.start(t); o.stop(t + 3.6) })
      note(); timer = setInterval(note, 1600)
    } else {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0)
      let last = 0
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = mode === 'Hujan' ? w * 0.25 : last * 3 }
      const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter()
      src.buffer = buf; src.loop = true; lp.frequency.value = mode === 'Hujan' ? 2500 : 700
      src.connect(lp).connect(out); src.start()
    }
    ref.current = { ctx, out, timer }; setOn(mode)
  }
  return <section><h2>Musik belajar</h2>
    {['Melodi tenang', 'Hujan', 'Brown noise'].map(m => <button key={m} aria-pressed={on === m} onClick={() => play(m)}>{on === m ? '❚❚' : '▶'} {m}</button>)}
    <label>Volume<input type="range" min="0" max="1" step="0.05" value={vol} onChange={e => { setVol(+e.target.value); if (ref.current) ref.current.out.gain.value = +e.target.value }} /></label>
    <label>Putar lagu dari perangkatmu<input type="file" accept="audio/*" onChange={e => { if (e.target.files[0]) { stop(); setLagu(URL.createObjectURL(e.target.files[0])) } }} /></label>
    {lagu && <audio src={lagu} controls loop autoPlay style={{ width: '100%' }} />}
  </section>
}

function Todo() {
  const [list, setList] = useSaved('todos', []), [text, setText] = useState('')
  const add = () => { if (text.trim()) { setList([...list, { id: Date.now(), text: text.trim(), done: false }]); setText('') } }
  const done = list.filter(t => t.done)
  return <section className="proyek"><h2>Proyek hari ini</h2>
    <p>{list.length === 0 ? 'Tulis pekerjaan pertamamu.' : done.length === list.length ? 'Tembok selesai, mantap!' : `${done.length} dari ${list.length} bata terpasang`}</p>
    <div className="tembok" aria-hidden="true">{list.map((t, i) => <i key={t.id} className={i < done.length ? 'isi' : ''} />)}</div>
    <input placeholder="Contoh: kerjakan 5 soal reaksi tumpuan" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
    <button onClick={add}>Tambah</button>
    <div className="tempel">{list.map(t => <article className={'catatan' + (t.done ? ' beres' : '')} key={t.id}>
      <button className="buang" aria-label={'Hapus: ' + t.text} onClick={() => setList(list.filter(x => x.id !== t.id))}>✕</button>
      <p>{t.text}</p>{t.done && <em>SELESAI</em>}
      <button className="cek" aria-pressed={t.done} onClick={() => setList(list.map(x => x.id === t.id ? { ...x, done: !x.done } : x))}>{t.done ? '✓ Beres' : 'Tandai selesai'}</button></article>)}</div>
    {done.length > 0 && <button onClick={() => setList(list.filter(t => !t.done))}>Bersihkan yang selesai</button>}
  </section>
}

const KAT = { keluar: ['Makan', 'Transport', 'Print/Fotokopi', 'Alat Kuliah', 'Kas/Iuran', 'Lainnya'], masuk: ['Uang Saku', 'Tambahan', 'Lainnya'] }
const rp = n => (n < 0 ? '−' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID')

function Saku() {
  const [data, setData] = useSaved('saku', { budget: 0, items: [] })
  const [bulan, setBulan] = useState(day().slice(0, 7)), [jenis, setJenis] = useState('keluar'), [nominal, setNominal] = useState('')
  const [kat, setKat] = useState(KAT.keluar[0]), [ket, setKet] = useState(''), [tgl, setTgl] = useState(day())
  const items = data.items.filter(x => x.tgl.startsWith(bulan)).sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id - a.id)
  const total = list => list.reduce((t, x) => t + x.nominal, 0)
  const keluar = total(items.filter(x => x.jenis === 'keluar')), masuk = total(items.filter(x => x.jenis === 'masuk'))
  const dana = data.budget + masuk, sisa = dana - keluar
  const persen = dana > 0 ? Math.min(100, keluar / dana * 100) : keluar > 0 ? 100 : 0
  const rekap = KAT.keluar.map(k => [k, total(items.filter(x => x.jenis === 'keluar' && x.kat === k))]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const simpan = e => {
    e.preventDefault()
    const n = Number(nominal)
    if (!(n > 0) || !tgl) return
    setData({ ...data, items: [...data.items, { id: Date.now(), tgl, jenis, kat, ket: ket.trim() || kat, nominal: n }] })
    setBulan(tgl.slice(0, 7)); setNominal(''); setKet('')
  }
  return <>
    <section><h2>Saku kuliah</h2>
      <label>Bulan<input type="month" value={bulan} onChange={e => setBulan(e.target.value || day().slice(0, 7))} /></label>
      <label>Budget bulanan (Rp)<input inputMode="numeric" value={data.budget || ''} placeholder="0" onChange={e => setData({ ...data, budget: Number(e.target.value.replace(/\D/g, '')) })} /></label>
      <div className="angka">{[['Terpakai', keluar], ['Masuk', masuk], ['Sisa', sisa]].map(([k, v]) => <p key={k}>{k}<b className={v < 0 ? 'minus' : ''}>{rp(v)}</b></p>)}</div>
      <div className="meter" role="progressbar" aria-label="Pemakaian dana" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(persen)}><i className={keluar > dana ? 'lewat' : ''} style={{ width: persen + '%' }} /></div></section>
    <section><h2>Catat cepat</h2><form onSubmit={simpan}>
      <div className="filter">{['keluar', 'masuk'].map(j => <button type="button" key={j} aria-pressed={jenis === j} onClick={() => { setJenis(j); setKat(KAT[j][0]) }}>{j === 'keluar' ? 'Keluar' : 'Masuk'}</button>)}</div>
      <input inputMode="numeric" enterKeyHint="done" aria-label="Nominal" placeholder="Nominal (Rp)" value={nominal} onChange={e => setNominal(e.target.value.replace(/\D/g, ''))} />
      <select aria-label="Kategori" value={kat} onChange={e => setKat(e.target.value)}>{KAT[jenis].map(k => <option key={k}>{k}</option>)}</select>
      <input aria-label="Keterangan" placeholder="Keterangan (opsional)" value={ket} onChange={e => setKet(e.target.value)} />
      <input type="date" aria-label="Tanggal" value={tgl} onChange={e => setTgl(e.target.value)} />
      <button type="submit">Simpan</button></form></section>
    {rekap.length > 0 && <section><h2>Pengeluaran per kategori</h2>{rekap.map(([k, v]) => <div className="rekap" key={k}><span>{k}</span><b>{rp(v)}</b><div className="meter"><i style={{ width: v / rekap[0][1] * 100 + '%' }} /></div></div>)}</section>}
    <section><h2>Riwayat</h2>{!items.length && <p>Belum ada catatan di bulan ini.</p>}
      {items.map(x => <div className="line" key={x.id}><div className="row"><b>{x.ket}</b><span>{x.tgl}, {x.kat}</span></div>
        <b className="nominal">{x.jenis === 'keluar' ? '−' : '+'}{rp(x.nominal)}</b>
        <button className="link" aria-label={'Hapus: ' + x.ket} onClick={() => { if (confirm('Hapus catatan ini?')) setData({ ...data, items: data.items.filter(y => y.id !== x.id) }) }}>Hapus</button></div>)}
      <p><small>Rutin Export JSON di bagian Backup pada tab Nilai supaya catatan aman.</small></p></section></>
}

function ToDo() {
  const [sub, setSub] = useState('Proyek')
  return <><div className="filter">{['Proyek', 'Saku'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>{t}</button>)}</div>{sub === 'Proyek' ? <Todo /> : <Saku />}</>
}

/* ---------- backup ---------- */
const KEYS = ['rs_profil', 'saku', 'todos', 'xp', 'tasks', 'cards', 'visit', 'nilai', 'nilai_mk', 'fokus_log', 'daily_log', 'rs_theme']
function Backup() {
  const unduh = () => {
    const data = Object.fromEntries(KEYS.map(k => [k, localStorage.getItem(k)]))
    const el = document.createElement('a')
    el.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); el.download = `ruang-sipil-backup-${day()}.json`; el.click()
    setTimeout(() => URL.revokeObjectURL(el.href), 1000)
  }
  const pulih = async e => {
    const input = e.target, file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const objek = v => v !== null && typeof v === 'object' && !Array.isArray(v)
      if (!objek(data)) throw 0
      for (const k of ['tasks', 'cards']) if (data[k] != null && !Array.isArray(JSON.parse(data[k]))) throw 0
      const cek = {
        rs_profil: v => objek(v) && typeof v.nama === 'string',
        saku: v => objek(v) && Number.isFinite(v.budget) && Array.isArray(v.items),
        xp: Number.isFinite, tasks: Array.isArray, cards: Array.isArray, todos: Array.isArray,
        visit: objek, nilai: objek, nilai_mk: objek, fokus_log: Array.isArray, daily_log: objek,
        rs_theme: v => v === 'dark' || v === 'light',
      }
      const sah = KEYS.filter(k => { try { return typeof data[k] === 'string' && cek[k](JSON.parse(data[k])) } catch { return false } })
      if (!sah.length) throw 0
      if (!confirm('Timpa data sekarang dengan isi backup?')) return
      sah.forEach(k => localStorage.setItem(k, data[k]))
      location.reload()
    } catch { alert('File backup tidak valid.') }
  }
  return <section><h2>Backup data</h2><p>File PDF tidak ikut diekspor, tetap tersimpan di browser ini.</p>
    <button onClick={unduh}>Export JSON</button><label>Import JSON<input type="file" accept=".json" onChange={pulih} /></label></section>
}

/* ---------- nilai per matkul & fokus berlog ---------- */
const DEFAULT_NILAI = { tugas: 80, bt: 20, uts: 70, bu: 30, ba: 50, target: 80 }
const hitungNeed = n => (n.target - (n.tugas * n.bt + n.uts * n.bu) / 100) / (n.ba / 100)
const statusNilai = n => {
  if (n.bt + n.bu + n.ba !== 100 || n.ba <= 0) return { label: 'Bobot ≠ 100%', cls: 'err', need: null }
  const need = hitungNeed(n)
  if (need > 100) return { label: 'Tidak terjangkau', cls: 'err', need }
  if (need <= 0) return { label: 'Sudah aman', cls: 'ok', need }
  if (need >= 85) return { label: 'Kritis', cls: 'warn', need }
  return { label: 'Terjangkau', cls: 'mid', need }
}

function Nilai({ onPoint, nilaiMk, setNilaiMk, fokusLog, onFocusDone, todayFocusCount }) {
  const [mk, setMk] = useState('Fisika')
  const n = { ...DEFAULT_NILAI, ...(nilaiMk[mk] || {}) }
  const setField = (k, val) => setNilaiMk(old => ({ ...old, [mk]: { ...DEFAULT_NILAI, ...(old[mk] || {}), [k]: val } }))
  const st = statusNilai(n)

  const [fokusMk, setFokusMk] = useState('Fisika')
  const [durasi, setDurasi] = useState(25)
  const [activeSess, setActiveSess] = useState(null) // { mk, min, end }
  const [now, setNow] = useState(Date.now())
  const [usai, setUsai] = useState('')
  const alarm = useRef(null)
  const finishRef = useRef(null)
  finishRef.current = (sess) => {
    const xpGain = sess.min * 2
    onPoint(xpGain)
    onFocusDone(sess.mk, sess.min)
    setUsai(`Sesi ${sess.min} menit ${sess.mk} selesai. +${xpGain} poin, istirahat 5 menit.`)
  }
  useEffect(() => {
    if (!activeSess) return
    const t = setInterval(() => {
      const ts = Date.now()
      setNow(ts)
      if (ts >= activeSess.end) {
        clearInterval(t)
        const finished = activeSess
        setActiveSess(null)
        finishRef.current?.(finished)
        bunyi()
        navigator.vibrate?.([300, 200, 300])
      }
    }, 500)
    return () => clearInterval(t)
  }, [activeSess])
  const siap = () => {
    if (!alarm.current || alarm.current.state === 'closed') alarm.current = new (window.AudioContext || window.webkitAudioContext)()
    alarm.current.resume()
    return alarm.current
  }
  const bunyi = () => {
    const ctx = siap()
    siap().resume().then(() => {
      if (ctx.state === 'closed') return
      for (let i = 0; i < 9; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.45 + Math.floor(i / 3) * 0.6
        o.frequency.value = 880; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.4)
      }
    }).catch(() => {})
  }
  useEffect(() => () => { alarm.current?.close() }, [])
  const mulai = () => {
    setUsai(''); setNow(Date.now())
    if (activeSess) { alarm.current?.close(); alarm.current = null; setActiveSess(null) }
    else { siap(); setActiveSess({ mk: fokusMk, min: durasi, end: Date.now() + durasi * 60e3 }) }
  }
  const s = activeSess ? Math.max(0, Math.ceil((activeSess.end - now) / 1000)) : durasi * 60
  const fInput = (k, label) => <label>{label}<input type="number" value={n[k]} onChange={e => setField(k, +e.target.value)} /></label>

  const summaryMk = MATKUL.map(([nama]) => {
    const d = nilaiMk[nama] ? { ...DEFAULT_NILAI, ...nilaiMk[nama] } : null
    return { nama, d, s: d ? statusNilai(d) : null }
  })
  const fokusByMk = [...MATKUL.map(m => m[0]), 'Umum'].map(nama => {
    const all = fokusLog.filter(x => find(x.mk)[0] === nama)
    const total = all.reduce((t, x) => t + x.min, 0)
    const today = all.filter(x => x.date === day()).reduce((t, x) => t + x.min, 0)
    return { nama, total, today }
  }).filter(x => x.total > 0).sort((a, b) => b.total - a.total)
  const maxMenit = fokusByMk[0]?.total || 1
  const totalMenit = fokusLog.reduce((t, x) => t + x.min, 0)
  const todayMenit = fokusLog.filter(x => x.date === day()).reduce((t, x) => t + x.min, 0)

  return <>
    <section><h2>Target nilai UAS per mata kuliah</h2>
      <Pilih label="Pilih mata kuliah target nilai" value={mk} onChange={setMk} />
      <div className="grid">{fInput('tugas', 'Nilai tugas')}{fInput('bt', 'Bobot tugas %')}{fInput('uts', 'Nilai UTS')}{fInput('bu', 'Bobot UTS %')}{fInput('ba', 'Bobot UAS %')}{fInput('target', 'Target akhir')}</div>
      <h3>{st.need === null ? 'Total bobot harus 100%.' : st.need > 100 ? `Target belum terjangkau, butuh ${st.need.toFixed(1)} di UAS.` : st.need <= 0 ? 'Target sudah aman.' : `Kamu butuh minimal ${st.need.toFixed(1)} di UAS.`}</h3>
      <div className="mk-nilai-list">{summaryMk.map(({ nama, d, s: stItem }) => <button type="button" key={nama} className={'mk-nilai-row' + (mk === nama ? ' aktif' : '')} style={{ '--c': find(nama)[2] }} onClick={() => setMk(nama)}>
        <span className="mk-nilai-left"><Badge mk={nama} /><b>{nama}</b></span>
        <span className={'mk-nilai-tag ' + (stItem ? stItem.cls : 'belum')}>{!stItem ? 'Belum diisi' : stItem.need === null ? 'Bobot!' : `UAS min ${stItem.need <= 0 ? '0' : stItem.need.toFixed(1)} · ${stItem.label} (Target ${d.target})`}</span>
      </button>)}</div>
    </section>
    <section><h2>Fokus {activeSess ? `${activeSess.min} menit · ${activeSess.mk}` : `${durasi} menit`}</h2>
      <div className="fokus-controls">
        <Pilih label="Mata kuliah fokus" value={fokusMk} onChange={setFokusMk} />
        <div className="preset-row">{[15, 25, 45].map(m => <button key={m} type="button" disabled={!!activeSess} aria-pressed={durasi === m} onClick={() => setDurasi(m)}>{m} mnt</button>)}</div>
      </div>
      <div className="timer">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</div>
      <div className="preset-row">
        <button onClick={mulai}>{activeSess ? 'Batalkan' : 'Mulai fokus'}</button>
        <button type="button" className="matkul-reset" onClick={bunyi}>Tes bunyi</button>
      </div>
      <p><small>Sesi hari ini: {todayFocusCount} sesi ({todayMenit} mnt) · Total semua: {totalMenit} mnt</small></p>
      {usai && <p className="alert" role="status">{usai}</p>}
      {fokusByMk.length > 0 && <div className="fokus-bars"><h3>Total durasi fokus per mata kuliah</h3>
        {fokusByMk.map(x => <div className="rekap" key={x.nama}>
          <span><Badge mk={x.nama} /> {x.nama}</span>
          <b>{x.total} mnt{x.today > 0 ? ` (+${x.today})` : ''}</b>
          <div className="meter"><i style={{ width: (x.total / maxMenit * 100) + '%', background: find(x.nama)[2] }} /></div>
        </div>)}</div>}
    </section>
  </>
}

/* ---------- sky, intro, profil, hero ---------- */
const STARS = Array.from({ length: 90 }, (_, i) => ({ left: (i * 61.8) % 100 + '%', top: (i * 37.7) % 100 + '%', width: 1 + i % 3, height: 1 + i % 3, animationDelay: (i % 7) * 0.5 + 's' }))
const Sky = () => <div className="sky" aria-hidden="true"><div className="stars">{STARS.map((st, i) => <i key={i} style={st} />)}<b className="jatuh" /></div>
  <div className="orb"><i /><i /><i /></div>{[0, 1, 2, 3].map(i => <span key={i} className="awan" style={{ top: 8 + i * 22 + '%', animationDuration: 50 + i * 17 + 's', animationDelay: -i * 23 + 's', scale: String(1 - i * 0.15) }} />)}</div>
const Judul = ({ no, label, children }) => <div className="judul"><small>{no} / {label}</small><h2>{children}</h2></div>

const AVATAR = ['👷', '👷‍♀️', '🧑‍🎓', '🦉', '🐱', '🚀', '🏗️', '🌉']
const Avatar = ({ p }) => <span className="avatar">{p?.foto?.startsWith('data:image/') ? <img src={p.foto} alt="" /> : p?.avatar || AVATAR[0]}</span>

function Intro() {
  const [tampil, setTampil] = useState(true)
  const tutup = () => setTampil(false)
  useEffect(() => {
    if (!tampil) return
    const t = setTimeout(tutup, 3400)
    return () => clearTimeout(t)
  }, [tampil])
  if (!tampil) return null
  return <button className="intro" onClick={tutup} aria-label="Lewati animasi pembuka">
    <svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {['M0 270H800', 'M40 270L80 190H280L320 270M80 190L120 270L160 190L200 270L240 190L280 270', 'M400 270V130H490V270M400 165H490M400 200H490M400 235H490M445 130V270', 'M510 270V170H570V270M510 205H570M510 240H570',
        'M660 270V40M690 270V40M660 270L690 230L660 190L690 150L660 110L690 70L660 40', 'M560 40H780M690 40L660 10L560 40M660 10L780 40M590 40V100M575 100H605V118H575Z'].map((d, i) => <path key={i} d={d} pathLength="1" style={{ animationDelay: i * 0.18 + 's' }} />)}
    </svg>
    <strong>{'Ruang Sipil'.split('').map((h, i) => <span key={i} style={{ animationDelay: 0.5 + i * 0.07 + 's' }}>{h === ' ' ? '\u00a0' : h}</span>)}</strong>
    <small>Bangun ilmumu, lantai demi lantai</small>
  </button>
}

function Profil({ awal, onSimpan, onBatal }) {
  const [p, setP] = useState({ nama: '', kampus: '', semester: '1', ...awal })
  const isi = k => e => setP({ ...p, [k]: e.target.value })
  const [galat, setGalat] = useState('')
  const foto = async e => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const img = await createImageBitmap(file), c = document.createElement('canvas'), m = Math.min(img.width, img.height)
      c.width = c.height = 160
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 160, 160)
      const data = c.toDataURL('image/jpeg', 0.85)
      setGalat(''); setP(old => ({ ...old, foto: data }))
    } catch { setGalat('Foto tidak bisa dibaca. Coba format JPG atau PNG.') }
  }
  return <div className="gate" role="dialog" aria-modal="true" aria-label="Profil"><form className="sheet" onSubmit={e => { e.preventDefault(); if (p.nama.trim()) onSimpan({ ...p, nama: p.nama.trim(), kampus: p.kampus.trim() }) }}>
    <h1>{awal ? 'Edit profil' : 'Selamat datang di Ruang Sipil'}</h1>
    <p>Kenalan dulu, ya. Data ini hanya tersimpan di browser perangkatmu.</p>
    <div className="pilih"><Avatar p={p} /><div>{AVATAR.map(a => <button type="button" key={a} aria-label={'Pilih avatar ' + a} aria-pressed={!p.foto && (p.avatar || AVATAR[0]) === a} onClick={() => setP({ ...p, avatar: a, foto: '' })}>{a}</button>)}</div></div>
    <label>Atau pakai foto sendiri<input type="file" accept="image/*" onChange={foto} /></label>{galat && <p role="alert">{galat}</p>}
    <label>Nama panggilan<input required maxLength="24" autoComplete="nickname" value={p.nama} onChange={isi('nama')} /></label>
    <label>Kampus (opsional)<input maxLength="60" value={p.kampus} onChange={isi('kampus')} /></label>
    <label>Semester<select value={p.semester} onChange={isi('semester')}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n}>{n}</option>)}</select></label>
    <button type="submit">{awal ? 'Simpan' : 'Mulai belajar'}</button>{onBatal && <button type="button" className="link" onClick={onBatal}>Batal</button>}
  </form></div>
}

function Hero({ go, profil }) {
  const h = new Date().getHours()
  return <header className="hero"><div><h1>Selamat {h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam'}, {profil?.nama || 'Insinyur'}</h1>{profil && <p>Semester {profil.semester}{profil.kampus && ' · ' + profil.kampus}</p>}
    <p className="kata">Mahasiswa sipil yang <span>{['Menghitung.', 'Menggambar.', 'Membangun.'].map((w, i) => <em key={w} style={{ animationDelay: i * 3 + 's' }}>{w}</em>)}</span></p>
    <button onClick={() => go('Kartu')}>Mulai ulangan</button><button className="ghost" onClick={() => go('Lab')}>Buka lab</button></div>
    <svg viewBox="0 0 320 120" aria-hidden="true"><path pathLength="1" d="M10 100H310L270 30H50L10 100M50 30L90 100L130 30L170 100L210 30L250 100L270 30" /></svg></header>
}

const TABS = ['Materi', 'Jadwal', 'Kartu', 'Lab', 'Nilai', 'To-Do']
const ICONS = ['M4 4h6l2 3h8v13H4z', 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5', 'M8 4h12v13H8zM4 8v13h12', 'M3 9h18M12 10l-4 8h8z', 'M4 20V10M10 20V4M16 20v-7M22 20H2', 'M4 4h16v11l-5 5H4zM15 20v-5h5M8 9h8M8 13h4']

export default function App() {
  useEffect(() => {
    try {
      if (window.Notification?.permission !== 'granted' || localStorage.getItem('rs_notif_date') === day()) return
      const dekat = (JSON.parse(localStorage.getItem('tasks')) || []).filter(t => daysLeft(t.date) >= 0 && daysLeft(t.date) <= 1)
      if (!dekat.length) return
      new Notification('Deadline dekat', { body: dekat.map(t => t.name).join(', ') })
      localStorage.setItem('rs_notif_date', day())
    } catch {}
  }, [])
  const [profil, setProfil] = useSaved('rs_profil', null), [ubah, setUbah] = useState(false)
  const perluProfil = !profil?.nama || ubah
  const [warm, setWarm] = useState(false), [theme, setTheme] = useSaved('rs_theme', 'dark'), [tab, setTab] = useState('Materi')
  const [f, setF] = useState('Semua'), [kartuF, setKartuF] = useState('Semua'), [jadwalF, setJadwalF] = useState('Semua')
  const [xp, setXp] = useSaved('xp', 0), [tasks, setTasks] = useSaved('tasks', []), [cards, setCards] = useSaved('cards', [])
  const [visit, setVisit] = useSaved('visit', { last: '', streak: 0 })
  const [daily, setDaily] = useSaved('daily_log', {})
  const [fokusLog, setFokusLog] = useSaved('fokus_log', [])
  const [nilaiMk, setNilaiMk] = useSaved('nilai_mk', () => {
    try {
      const old = JSON.parse(localStorage.getItem('nilai'))
      return old && typeof old === 'object' ? { Fisika: { ...DEFAULT_NILAI, ...old } } : {}
    } catch { return {} }
  })
  const [docs, setDocs] = useState([]), [docErr, setDocErr] = useState(false)
  const loadDocs = () => db('readonly', s => s.getAll()).then(r => { setDocs(r); setDocErr(false); return r }).catch(err => { setDocErr(true); throw err })
  const point = v => setXp(x => x + v)

  const todayKey = day()
  const todayLog = { ...emptyToday(), ...(daily[todayKey] || {}) }
  const streakDone = todayLog.cards >= 5 || todayLog.focusCount >= 1
  const yDate = new Date(); yDate.setDate(yDate.getDate() - 1)
  const streakCount = (visit.last === todayKey || visit.last === day(yDate)) ? visit.streak : 0

  useEffect(() => { loadDocs().catch(() => {}); navigator.storage?.persist?.() }, [])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    if (!streakDone) return
    const tk = day(), y = new Date(); y.setDate(y.getDate() - 1)
    const yStr = day(y)
    setVisit(old => {
      if (old.last === tk) return old
      return { last: tk, streak: old.last === yStr ? old.streak + 1 : 1 }
    })
  }, [streakDone])

  const recordCard = () => {
    const tk = day()
    setDaily(old => {
      const cur = { ...emptyToday(), ...(old[tk] || {}) }
      return { ...old, [tk]: { ...cur, cards: cur.cards + 1 } }
    })
  }
  const recordFocus = (mk, min) => {
    const tk = day()
    setFokusLog(old => [...old, { id: uid(), date: tk, mk, min }])
    setDaily(old => {
      const cur = { ...emptyToday(), ...(old[tk] || {}) }
      return { ...old, [tk]: { ...cur, focusCount: cur.focusCount + 1, focusMin: cur.focusMin + min } }
    })
  }
  const addWarmupXp = amt => {
    const tk = day()
    setDaily(old => {
      const cur = { ...emptyToday(), ...(old[tk] || {}) }
      return { ...old, [tk]: { ...cur, warmupXp: cur.warmupXp + amt } }
    })
  }
  const recordWarmupDone = () => {
    const tk = day()
    setDaily(old => {
      const cur = { ...emptyToday(), ...(old[tk] || {}) }
      return { ...old, [tk]: { ...cur, warmup: cur.warmup + 1 } }
    })
  }
  const saveCardFromQuiz = ({ q, a, hint, mk }) => {
    if (cards.some(c => normQ(c.q) === normQ(q))) return 'exists'
    setCards(old => [...old, { id: uid(), q: q.trim(), a: a.trim(), hint: (hint || '').trim(), mk: resolveMk(mk, 'Umum'), box: 0, due: day(), lapses: 0 }])
    return 'added'
  }

  const pilihMatkul = n => { setF(n); document.getElementById('gudang')?.scrollIntoView({ behavior: 'smooth' }) }
  const bukaKartu = n => { setKartuF(n); setTab('Kartu'); window.scrollTo({ top: 0 }) }
  const bukaTugas = n => { setJadwalF(n); setTab('Jadwal'); window.scrollTo({ top: 0 }) }
  const adaUmum = docs.some(d => find(d.mk)[0] === 'Umum') || cards.some(c => find(c.mk)[0] === 'Umum') || tasks.some(t => find(t.mk)[0] === 'Umum')
  const daftarMatkul = adaUmum ? [...MATKUL, ['Umum', 'UMM', '#8B98B1']] : MATKUL
  const soon = tasks.filter(t => daysLeft(t.date) >= 0 && daysLeft(t.date) <= 3)

  return <><style>{CSS}</style><Sky />
    <div className="app" inert={warm || perluProfil ? '' : undefined}><aside><h1>Ruang Sipil</h1><button className="akun" aria-label="Edit profil" onClick={() => setUbah(true)}><Avatar p={profil} /><b>{profil?.nama}</b></button><p><b>{Math.floor(xp / 50)} lantai</b><br />{50 - xp % 50} poin lagi</p>
      <p className={'streak-pill' + (streakDone ? ' ok' : '')}><b>Streak {streakCount} hari</b><small>{streakDone ? '✓ Terkunci hari ini' : `${Math.min(5, todayLog.cards)}/5 kartu · ${Math.min(1, todayLog.focusCount)}/1 fokus`}</small></p>
      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Tema terang' : 'Tema gelap'}</button>
      <button onClick={() => setWarm(true)}>Daily Warmup</button>
      <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); window.scrollTo({ top: 0 }) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[TABS.indexOf(t)]} /></svg>{t}</button>)}</nav></aside>
      <main>{tab === 'Materi' && <><Hero go={t => t === 'Kartu' ? bukaKartu('Semua') : setTab(t)} profil={profil} /><div className="stats">
          {[[streakDone ? 'Streak ✓' : `Streak (${Math.min(5, todayLog.cards)}/5)`, streakCount + ' hari', () => bukaKartu('Semua')], ['Kartu hari ini', cards.filter(c => c.due <= day()).length, () => bukaKartu('Semua')], ['Deadline dekat', soon.length, () => bukaTugas('Semua')], ['Total poin', xp, () => setTab('Nilai')]].map(([k, v, go]) =>
            <button key={k} onClick={go}><b>{v}</b>{k}</button>)}</div>
          <Judul no="01" label="Mata kuliah">Tujuh fondasi semester ini.</Judul>
          <section className="matkul-sec">
            <div className="matkul-head">
              <div>
                <h3>Daftar mata kuliah</h3>
                <p>Klik baris untuk membuka PDF di bawah, atau kotak kanan untuk Kartu &amp; Tugas.</p>
              </div>
              {f !== 'Semua' && <button type="button" className="matkul-reset" onClick={() => setF('Semua')}>Tampilkan semua</button>}
            </div>
            <div className="matkul-list">{daftarMatkul.map(([n, k, c], i) => {
              const jmlPdf = docs.filter(d => cocok(n, d.mk)).length
              return <div className={'matkul-row' + (f === n ? ' aktif' : '')} style={{ '--c': c }} key={n}>
                <button type="button" className="matkul-main" onClick={() => pilihMatkul(n)}>
                  <span className="matkul-kode"><i />{String(i + 1).padStart(2, '0')} · {k}</span>
                  <span className="matkul-info">
                    <b>{n}</b>
                    <small>{jmlPdf > 0 ? `${jmlPdf} PDF tersimpan` : 'Belum ada PDF'}</small>
                  </span>
                </button>
                <AksiMatkul mk={n} cards={cards} tasks={tasks} onKartu={bukaKartu} onTugas={bukaTugas} />
              </div>
            })}</div>
          </section></>}
        {soon.length > 0 && <div className="alert">Deadline dalam 3 hari: {soon.map(t => t.name).join(', ')}</div>}
        <div hidden={tab !== 'Materi'}><Musik /></div>
        {tab === 'Materi' && <><div id="gudang"><Judul no="02" label="Gudang materi">Semua PDF, satu pencarian.</Judul></div>
          <Materi f={f} setF={setF} docs={docs} loadDocs={loadDocs} docErr={docErr} cards={cards} tasks={tasks} onKartu={bukaKartu} onTugas={bukaTugas} /></>}
        {tab === 'Jadwal' && <Jadwal tasks={tasks} setTasks={setTasks} f={jadwalF} setF={setJadwalF} />}
        {tab === 'Kartu' && <Kartu cards={cards} setCards={setCards} onPoint={point} onReview={recordCard} f={kartuF} setF={setKartuF} todayCards={todayLog.cards} />}
        {tab === 'Lab' && <Lab />}
        {tab === 'To-Do' && <ToDo />}
        <div hidden={tab !== 'Nilai'}><Nilai onPoint={point} nilaiMk={nilaiMk} setNilaiMk={setNilaiMk} fokusLog={fokusLog} onFocusDone={recordFocus} todayFocusCount={todayLog.focusCount} /><Backup /></div></main></div>
    <Intro />
    {perluProfil && <Profil awal={profil?.nama ? profil : null} onSimpan={p => { setProfil(p); setUbah(false) }} onBatal={profil?.nama ? () => setUbah(false) : null} />}
    {warm && <Quiz cards={cards} onDone={() => setWarm(false)} onWarmupPoint={amt => { point(amt); addWarmupXp(amt) }} onFinishWarmup={recordWarmupDone} onSaveCard={saveCardFromQuiz} warmupXpToday={todayLog.warmupXp} />}
  </>
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Plus+Jakarta+Sans:wght@400;700&family=JetBrains+Mono&display=swap');
:root{--ink:#111a3a;--blue:#2448ff;--lime:#c8f560;--coral:#ff6a4d;--card:#111622;--soft:#182032;--bg:#0B0E14;--text:#E8ECF4;--line:#232E45;--grafik:#38bdf8;color-scheme:dark}
:root[data-theme=light]{--card:#fff;--soft:#ECE8DF;--bg:#F4F2EC;--text:#141923;--line:#D9D2C4;--grafik:#1d4ed8;color-scheme:light}
body{margin:0;font:16px/1.55 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--text);background:#0b1026;-webkit-tap-highlight-color:transparent}
[data-theme=light] body{background:#bfe3ff}
section{background:color-mix(in srgb,var(--card) 82%,transparent);backdrop-filter:blur(12px);border:1px solid var(--line);border-radius:24px;padding:22px;margin-bottom:18px;box-shadow:0 14px 40px #2448ff14;animation:rise .5s both}

*{box-sizing:border-box}
h1,h2,h3,.timer{font-family:'Bricolage Grotesque',sans-serif;line-height:1.1;margin:.2em 0 .5em}
.app{display:grid;grid-template-columns:250px minmax(0,1fr);min-height:100vh}
aside{background:var(--ink);color:#fff;padding:22px;text-align:center;margin:12px;border-radius:28px;position:sticky;top:12px;height:calc(100vh - 24px);overflow:auto}
nav{display:grid;gap:6px}nav button{background:transparent;color:#fff}nav .on{background:var(--lime);color:var(--ink)}
main{padding:24px;max-width:960px;width:100%}
.hero{display:flex;flex-wrap:wrap;align-items:center;gap:16px;background:linear-gradient(125deg,#2448ff,#1a2a9c);color:#fff;border-radius:32px;padding:28px;margin-bottom:20px;animation:rise .6s both}
.hero>div{flex:1 1 300px}.hero h1{font-size:clamp(30px,5vw,48px)}.hero svg{flex:1 1 220px;max-width:320px}
.hero path{fill:none;stroke:var(--lime);stroke-width:4;stroke-linejoin:round;stroke-dasharray:1;animation:draw 2s ease both}.ghost{background:transparent;color:#fff;box-shadow:inset 0 0 0 2px #fff}

section:nth-of-type(2){animation-delay:.08s}section:nth-of-type(3){animation-delay:.16s}section:nth-of-type(n+4){animation-delay:.24s}
input,button,textarea{font:inherit;padding:11px 18px;margin:4px 6px 4px 0;border:2px solid var(--line);border-radius:14px;max-width:100%}
button{background:var(--lime);border-color:transparent;border-radius:99px;font-weight:700;cursor:pointer;transition:transform .18s cubic-bezier(.3,1.8,.5,1),filter .18s}
button:hover:not(:disabled){transform:translateY(-3px) scale(1.03);filter:brightness(1.05)}button:active:not(:disabled){transform:scale(.94)}
button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid var(--coral);outline-offset:2px}input:focus,textarea:focus{border-color:var(--blue)}
.search{width:100%;font-size:19px;margin-bottom:18px;padding:16px 22px}
.row{display:block;flex:1;width:100%;text-align:left;border-radius:14px;font-weight:400;overflow-wrap:anywhere}.row b,.row span{display:block}
button.row:hover{transform:translateX(6px)!important}.line{display:flex;align-items:center;flex-wrap:wrap}.link{background:none;color:inherit;text-decoration:underline}
.urgent{border-left:6px solid var(--coral);padding:10px 14px}.alert{background:var(--coral);color:var(--ink);font-weight:700;padding:12px 18px;border-radius:16px;margin-bottom:16px}
.flash{animation:flip .4s both}iframe{width:100%;height:70vh;border:0}svg{width:100%}label{display:block}label input{display:block;width:100%}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.timer{font-size:72px}
.gate{position:fixed;inset:0;z-index:50;display:flex;overflow-y:auto;overscroll-behavior:contain;background:var(--blue);padding:16px}.sheet{background:var(--card);box-shadow:0 14px 40px #2448ff14;border-radius:32px;padding:30px;max-width:540px;width:100%;animation:rise .6s both}
.opt{display:block;width:100%}.opt.right{background:var(--lime);animation:pop .4s}.opt.wrong{background:var(--coral);animation:shake .4s}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}@keyframes draw{from{stroke-dashoffset:1}}@keyframes flip{from{transform:rotateX(-70deg);opacity:0}}
@keyframes pop{50%{transform:scale(1.05)}}@keyframes shake{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
@media(max-width:700px){.app{display:block}aside{position:static;height:auto}main{padding:12px}nav{grid-template-columns:repeat(3,1fr)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

.sheet{color:var(--text)}
input,textarea{background:var(--card);color:var(--text);min-height:46px;font-size:16px}button{min-height:44px;color:var(--ink)}
.row,.opt,.search{background:var(--soft);color:var(--text)}.link,.ghost,nav button{color:inherit}.hero .ghost{color:#fff}.opt.right,.opt.wrong{color:var(--ink)}.timer{color:#5b76ff}
nav button{display:flex;align-items:center;gap:10px;margin:0}nav svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}nav .on{color:var(--ink)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:18px}.stats button{background:color-mix(in srgb,var(--card) 82%,transparent);backdrop-filter:blur(12px);color:var(--text);border-radius:20px;margin:0;font-weight:400;font-size:13px;padding:12px}
.stats b{display:block;font:800 28px 'Bricolage Grotesque',sans-serif}
main{margin:0 auto;min-width:0}
@media(min-width:701px) and (max-width:1000px){.app{grid-template-columns:190px minmax(0,1fr)}aside{padding:14px;margin:8px}main{padding:14px}}
@media(max-width:1000px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){
main{padding:12px 12px calc(96px + env(safe-area-inset-bottom))}
aside{margin:0;border-radius:0 0 28px 28px;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;overflow:visible}
nav{position:fixed;z-index:20;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:6px;border-radius:22px;background:#111a3af2;color:#fff;box-shadow:0 8px 30px #0006}
nav button{flex-direction:column;gap:2px;font-size:11px;padding:6px 0;border:0;border-radius:16px}
section,.hero{padding:18px;border-radius:22px}input:not([type=checkbox]),textarea,section>button,.flash button{width:100%;margin-right:0}.hero svg{display:none}iframe{height:60vh}}
select{font:inherit;font-size:16px;min-height:46px;padding:8px 12px;margin:4px 6px 4px 0;border-radius:14px;background:var(--card);color:var(--text);border:2px solid var(--line);max-width:100%}
.badge{display:inline-flex;align-items:center;gap:6px;border:1px solid;border-radius:99px;padding:1px 9px;font:13px 'JetBrains Mono',monospace;color:var(--text)}.badge i{width:8px;height:8px;border-radius:50%}
.filter{display:flex;gap:6px;overflow-x:auto;padding:4px 0 12px}.filter button{white-space:nowrap;flex:none;margin:0}button[aria-pressed=false]{background:var(--soft);color:var(--text)}
.kanvas{display:block;max-width:520px;margin:auto;touch-action:none;font-weight:700}.rumus,.timer,.stats b{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.rumus{background:var(--soft);padding:10px 14px;border-radius:14px;overflow-x:auto;margin-top:8px}

.sky{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background:linear-gradient(#070b1f,#16214d 60%,#2b2f66)}
.sky:before{content:'';position:absolute;inset:0;background:linear-gradient(#8ecbff,#d9efff 55%,#ffe2b8);opacity:0;transition:opacity 1.2s}[data-theme=light] .sky:before{opacity:1}
.stars{position:absolute;inset:0;transition:opacity 1s}[data-theme=light] .stars{opacity:0}.stars i{position:absolute;background:#fff;border-radius:50%;animation:kelip 3s infinite}
.jatuh{position:absolute;top:8%;left:85%;width:130px;height:2px;background:linear-gradient(90deg,#fff,transparent);rotate:-32deg;opacity:0;animation:jatuh 20s linear 2s infinite}
.orb{position:absolute;top:7%;right:8%;width:90px;height:90px;border-radius:50%;background:#e8ecf7;box-shadow:0 0 50px #c9d4ff99;transition:background 1.2s,box-shadow 1.2s,rotate 1.2s}
.orb i{position:absolute;border-radius:50%;background:#bcc4da;width:20px;height:20px;top:18px;left:22px;transition:opacity 1s}.orb i+i{width:13px;height:13px;top:52px;left:50px}.orb i+i+i{width:9px;height:9px;top:58px;left:20px}
[data-theme=light] .orb{background:#ffc93c;box-shadow:0 0 0 14px #ffd96644,0 0 80px 30px #ffb34788;rotate:360deg}[data-theme=light] .orb i{opacity:0}
.awan{position:absolute;left:-240px;width:200px;height:56px;border-radius:99px;background:#8d9bd0;opacity:.2;animation:awan linear infinite}.awan:before,.awan:after{content:'';position:absolute;background:inherit;border-radius:50%;width:90px;height:90px;bottom:8px;left:30px}.awan:after{width:66px;height:66px;left:100px}[data-theme=light] .awan{background:#fff;opacity:.85}
@keyframes awan{to{transform:translateX(calc(100vw + 480px))}}@keyframes kelip{50%{opacity:.25}}@keyframes jatuh{0%{translate:0 0;opacity:1}6%{translate:-60vw 38vw;opacity:0}100%{opacity:0}}

.judul{margin:36px 0 14px}.judul small{font:13px 'JetBrains Mono',monospace;letter-spacing:.08em}.judul h2{font-size:clamp(28px,5vw,44px);margin:4px 0}
.kata span{display:inline-grid;vertical-align:bottom;font-weight:700;color:#c8f560}.kata em{grid-area:1/1;opacity:0;animation:ganti 9s infinite both}.kata em:first-child{opacity:1}
@keyframes ganti{0%{opacity:0;translate:0 14px}5%,30%{opacity:1;translate:0 0}35%,100%{opacity:0;translate:0 -14px}}
.proyek{border:2px dashed #f5a623}.tembok{display:flex;flex-wrap:wrap-reverse;gap:4px;margin-bottom:10px}
.tembok i{width:46px;height:20px;border:2px dashed var(--line);border-radius:4px}.tembok i.isi{border:0;background:linear-gradient(#e8825f,#c85a3a);animation:pasang .5s cubic-bezier(.3,1.8,.5,1)}
@keyframes pasang{from{translate:0 -30px;opacity:0}}@keyframes cap{from{scale:2.5;opacity:0}}
.tempel{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px;margin:22px 0 12px}
.catatan{position:relative;display:flex;flex-direction:column;justify-content:space-between;min-height:170px;padding:26px 14px 10px;color:#2b2414;background:#ffe970;box-shadow:0 12px 18px #0004;border-radius:3px 3px 26px 3px;rotate:-2deg;transition:rotate .2s,translate .2s;animation:tempelkan .45s cubic-bezier(.3,1.8,.5,1)}
.catatan:nth-child(4n+2){background:#ffb3c7;rotate:2deg}.catatan:nth-child(4n+3){background:#a8e6ff;rotate:-1deg}.catatan:nth-child(4n){background:#c8f59a;rotate:1.5deg}.catatan:hover{rotate:0deg;translate:0 -5px}
.catatan:before{content:'';position:absolute;top:-10px;left:50%;translate:-50% 0;width:68px;height:22px;background:#ffffff99;box-shadow:0 1px 4px #0002;rotate:-3deg}
.catatan p{margin:0 0 10px;font-weight:700;overflow-wrap:anywhere}.catatan.beres p{text-decoration:line-through;opacity:.55}
.catatan button{margin:0;background:#ffffffa6;color:#2b2414;font-size:13px;padding:6px 10px}.catatan .buang{position:absolute;top:2px;right:2px;background:none}
.catatan em{align-self:center;font:800 16px 'JetBrains Mono',monospace;color:#c81e1e;border:3px double;border-radius:6px;padding:2px 8px;rotate:-12deg;margin-bottom:8px;animation:cap .4s}
@keyframes tempelkan{from{scale:1.4;opacity:0}}
.gulir{overflow:hidden;padding:8px 0 14px;mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.gulir>div{display:flex;width:max-content;animation:gulir 28s linear infinite}.gulir>div>div{display:flex;gap:10px;padding-right:10px}
.gulir:hover>div,.gulir:active>div,.gulir:focus-within>div{animation-play-state:paused}
.gulir button{margin:0;white-space:nowrap;border:2px solid var(--c)}.gulir button:nth-child(odd){rotate:-2deg}.gulir button:nth-child(even){rotate:2deg}
@keyframes gulir{to{transform:translateX(-50%)}}
.gate .sheet{margin:auto}summary{cursor:pointer;min-height:44px;font-weight:700;display:flex;align-items:center}
@media(max-width:700px),(prefers-reduced-motion:reduce){.gulir{overflow-x:auto;mask-image:none}.gulir>div{animation:none}.gulir>div>div[aria-hidden=true]{display:none}}
.angka{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.angka p{margin:8px 0;background:var(--soft);border-radius:14px;padding:10px 12px}
.angka b{display:block;font-size:20px;overflow-wrap:anywhere}.angka b,.rekap b,.nominal{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.minus{color:var(--coral)}
.meter{height:12px;border-radius:99px;background:var(--soft);overflow:hidden}.meter i{display:block;height:100%;max-width:100%;background:var(--grafik)}.meter i.lewat{background:var(--coral)}
.rekap{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin-bottom:12px;align-items:center}.rekap .meter{grid-column:1/-1}.line .row{min-width:140px}.nominal{margin:0 8px}
@media(max-width:700px){form select,form button[type=submit]{width:100%;margin-right:0}}

/* liquid glass */
:root{--kaca:rgba(24,30,54,.48);--kilau:inset 0 1px 0 #ffffff4d,inset 0 -1px 0 #ffffff14,0 18px 50px #00000040;--tepi:#ffffff26;--blur:blur(26px) saturate(190%)}
:root[data-theme=light]{--kaca:rgba(255,255,255,.46);--kilau:inset 0 1px 0 #fff,inset 0 -1px 0 #ffffff80,0 18px 50px #1c3a7a1f;--tepi:#ffffffb3}
body,input,button,select,textarea{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Plus Jakarta Sans',system-ui,sans-serif}
h1,h2,h3,.judul h2,.matkul-info b,.stats b{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:-.035em;font-weight:800}
.sky:after{content:'';position:absolute;inset:-25%;background:radial-gradient(circle at 25% 30%,#0a84ff80,transparent 24%),radial-gradient(circle at 75% 40%,#bf5af266,transparent 24%),radial-gradient(circle at 45% 78%,#ff375f59,transparent 22%),radial-gradient(circle at 80% 80%,#64d2ff66,transparent 22%);animation:alir 18s ease-in-out infinite alternate}
@keyframes alir{50%{transform:translate(8%,-6%) rotate(20deg) scale(1.12)}100%{transform:translate(-8%,7%) rotate(-18deg)}}
section,.stats button,.sheet,.judul{background:var(--kaca);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border:1px solid var(--tepi);box-shadow:var(--kilau);border-radius:30px}
.judul{padding:14px 22px}.stats button{border-radius:24px}
input,select,textarea,.search{background:var(--kaca);border:1px solid var(--tepi);box-shadow:inset 0 1px 3px #0000001f;border-radius:18px}
button{background:linear-gradient(180deg,#3b9dff,#0a74f0);color:#fff;box-shadow:inset 0 1px 0 #ffffff80,0 6px 16px #0a84ff40}
button[aria-pressed=false],.row,.opt{background:var(--kaca);color:var(--text);box-shadow:inset 0 1px 0 #ffffff40}.link{background:none;box-shadow:none}
button:active:not(:disabled){transform:scale(.92,.88)}
.hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#0a84ffcc,#5e5ce6b3 55%,#bf5af299);border:1px solid #ffffff40;box-shadow:var(--kilau);border-radius:40px}
.hero:before{content:'';position:absolute;width:260px;height:260px;right:-50px;bottom:-90px;background:linear-gradient(135deg,#ffffff59,#64d2ff33);border-radius:42% 58% 63% 37%/45% 40% 60% 55%;animation:cair 9s ease-in-out infinite alternate}.hero>*{position:relative}
@keyframes cair{50%{border-radius:63% 37% 38% 62%/55% 62% 38% 45%;transform:rotate(60deg) scale(1.15)}100%{border-radius:38% 62% 45% 55%/62% 38% 62% 38%;transform:rotate(130deg)}}
.hero button{background:#fffffff2;color:#0a64d8}.hero .ghost{background:#ffffff2e;box-shadow:inset 0 1px 0 #ffffff80}
nav button{background:none;box-shadow:none;border-radius:18px}nav .on{background:linear-gradient(180deg,#ffffff47,#ffffff1f);box-shadow:inset 0 1px 0 #ffffff99,0 6px 18px #0003;color:var(--text)}
[data-theme=light] nav .on{background:#fff;color:#0a64d8}
aside{background:var(--kaca);color:var(--text);border:1px solid var(--tepi);box-shadow:var(--kilau)}
@media(min-width:701px){aside{-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border-radius:34px}}
@media(max-width:700px){nav{background:var(--kaca);color:var(--text);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border:1px solid var(--tepi);box-shadow:var(--kilau);border-radius:30px}nav button{border-radius:24px}}
.gate{background:#0b1026a6;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}form.sheet label{margin-bottom:10px}form.sheet label input,form.sheet label select,form.sheet button[type=submit]{display:block;width:100%}
.avatar{display:inline-grid;place-items:center;width:72px;height:72px;flex:none;border-radius:50%;overflow:hidden;font-size:38px;background:linear-gradient(135deg,#64d2ff,#5e5ce6);border:2px solid #ffffffb3}.avatar img{width:100%;height:100%;object-fit:cover}
.akun{display:flex;flex-direction:column;align-items:center;gap:4px;margin:0 auto 8px;background:none;box-shadow:none;color:inherit}
.pilih{display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:10px}.pilih div{display:flex;flex-wrap:wrap;justify-content:center}.pilih button{font-size:22px;padding:4px 10px}.pilih button[aria-pressed=true]{outline:3px solid #0a84ff}
.intro{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;margin:0;padding:20px;border-radius:0;color:#fff;background:linear-gradient(#ffffff0d 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,#ffffff0d 1px,transparent 1px) 0 0/32px 32px,linear-gradient(#08112b,#123a7a);animation:redup .9s ease 2.5s forwards}
.intro:hover:not(:disabled),.intro:active:not(:disabled){transform:none;filter:none}
.intro svg{position:absolute;left:0;bottom:0;width:100%;height:65%}.intro path{fill:none;stroke:#64d2ff;stroke-width:3;stroke-linejoin:round;stroke-dasharray:1;opacity:.6;animation:draw 1.4s ease both}
.intro strong{position:relative;font-size:clamp(44px,12vw,110px);letter-spacing:-.04em;white-space:nowrap;margin-bottom:8px}.intro strong span{display:inline-block;animation:huruf .7s cubic-bezier(.2,1.6,.4,1) both}
.intro small{position:relative;font-size:15px;font-weight:400;animation:rise .8s 1.4s both}
@keyframes huruf{from{opacity:0;transform:translateY(40px) scale(.6);filter:blur(10px)}}@keyframes redup{to{opacity:0;visibility:hidden}}

/* section daftar mata kuliah & materi berjejer ke bawah */
#gudang{scroll-margin-top:16px}
.matkul-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--tepi)}
.matkul-head h3{margin:0 0 4px;font-size:22px}.matkul-head p{margin:0;font-size:13px;opacity:.78}
.matkul-reset{background:color-mix(in srgb,var(--soft) 80%,transparent);border:1px solid var(--tepi);color:var(--text);box-shadow:none;font-size:13px;padding:8px 14px;min-height:38px;margin:0;white-space:nowrap}
.matkul-list,.materi-list{display:flex;flex-direction:column;gap:10px}
.matkul-row{display:flex;align-items:stretch;justify-content:space-between;gap:10px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi);border-left:5px solid var(--c);border-radius:18px;padding:6px;transition:border-color .2s,background .2s,transform .2s}
.matkul-row:hover{border-color:var(--c);background:color-mix(in srgb,var(--c) 12%,var(--soft));transform:translateX(3px)}
.matkul-row.aktif{border-color:var(--c);background:color-mix(in srgb,var(--c) 18%,var(--soft));box-shadow:0 0 0 1px var(--c),0 8px 22px color-mix(in srgb,var(--c) 22%,transparent)}
.matkul-main{flex:1;min-width:0;display:flex;align-items:center;gap:14px;text-align:left;background:transparent;box-shadow:none;border:0;color:var(--text);border-radius:12px;margin:0;padding:10px 12px;min-height:54px}
.matkul-main:hover:not(:disabled){transform:none;filter:none}
.matkul-kode{flex:none;display:inline-flex;align-items:center;gap:6px;font:700 12px 'JetBrains Mono',monospace;color:var(--text);background:color-mix(in srgb,var(--c) 18%,var(--card));border:1px solid color-mix(in srgb,var(--c) 60%,transparent);border-radius:10px;padding:5px 9px;white-space:nowrap}
.matkul-kode i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.matkul-info{min-width:0;display:flex;flex-direction:column;gap:2px}
.matkul-info b{font-size:17px;line-height:1.2;color:var(--text);overflow-wrap:anywhere}
.matkul-info small{font-size:13px;font-weight:400;opacity:.78;color:var(--text)}
.matkul-kanan{display:flex;align-items:stretch;gap:8px;flex:none}
.mk-box{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:68px;margin:0;padding:8px 10px;border-radius:14px;border:1px solid transparent;line-height:1.1;color:#fff}
.mk-box:hover:not(:disabled){transform:translateY(-2px);filter:brightness(1.08)}
.mk-box b{font:800 19px/1 'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}
.mk-box span{font-size:11px;font-weight:700;letter-spacing:.03em;margin-top:3px}
.mk-box.kartu{background:linear-gradient(180deg,#0ea5e9,#0369a1);box-shadow:inset 0 1px 0 #ffffff66,0 6px 14px #0284c738}
.mk-box.tugas{background:linear-gradient(180deg,#fb923c,#ea580c);box-shadow:inset 0 1px 0 #ffffff66,0 6px 14px #ea580c38}
.mk-box.kartu.kosong{background:#0ea5e924;border-color:#38bdf866;color:var(--text);box-shadow:none}
.mk-box.tugas.kosong{background:#fb923c24;border-color:#fb923c66;color:var(--text);box-shadow:none}
.matkul-kanan.ringkas .mk-box{min-width:58px;padding:6px 8px;border-radius:12px}
.matkul-kanan.ringkas .mk-box b{font-size:15px}
.matkul-kanan.ringkas .mk-box span{font-size:10px}
.gudang-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--tepi)}
.gudang-head h2{margin:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.gudang-head small{display:block;font-size:13px;opacity:.75;margin-top:4px}
.materi-item{display:flex;align-items:center;gap:8px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi);border-left:4px solid var(--c,var(--line));border-radius:16px;padding:6px 10px 6px 6px}
.materi-item .row{flex:1;min-width:0;background:transparent;box-shadow:none;border:0;border-radius:11px;margin:0;padding:10px 12px;color:var(--text);text-align:left}
.materi-item .row:hover:not(:disabled){transform:translateX(4px)!important;background:color-mix(in srgb,var(--c,#38bdf8) 10%,transparent)}
.materi-item .row b{font-size:15px;margin-bottom:2px}
.materi-item .row span{font-size:13px;opacity:.78}
.materi-item .link{flex:none;margin:0;padding:8px 12px;font-size:13px;min-height:40px}

/* fitur baru: streak, quiz, import massal, balok, nilai per matkul, log fokus */
.streak-pill{background:color-mix(in srgb,var(--soft) 75%,transparent);border:1px solid var(--tepi);border-radius:16px;padding:8px 10px;margin:8px 0 12px}
.streak-pill.ok{border-color:#22c55e88;background:#22c55e22}
.streak-pill b,.streak-pill small{display:block}.streak-pill small{font-size:12px;opacity:.82}
.quiz-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.quiz-top h1{margin:0}.quiz-top small{opacity:.78;font-size:12px}.quiz-top select{margin:0;min-height:40px;font-size:14px}
.quiz-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.quiz-feedback{margin-top:12px;padding-top:10px;border-top:1px solid var(--tepi)}
.quiz-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.quiz-actions button{margin:0}
.btn-save-card{background:linear-gradient(180deg,#fb923c,#ea580c);color:#fff;margin:4px 0 6px;box-shadow:inset 0 1px 0 #ffffff66,0 6px 14px #ea580c38}
.save-status{font-size:13px;font-weight:700;color:#22c55e;margin:4px 0}
.import-box textarea{width:100%;margin:8px 0;min-height:110px;resize:vertical;font:13px/1.45 'JetBrains Mono',monospace}
.import-box code{background:var(--soft);padding:1px 6px;border-radius:6px;font:12px 'JetBrains Mono',monospace}
.preset-row{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.preset-row button{margin:0}
.weak-sec h3{margin-top:0}.weak-pills{display:flex;flex-wrap:wrap;gap:8px}
.weak-pill{display:inline-flex;align-items:center;gap:8px;background:color-mix(in srgb,var(--c) 16%,var(--soft));border:1px solid color-mix(in srgb,var(--c) 55%,transparent);color:var(--text);box-shadow:none;padding:8px 12px;margin:0;font-size:13px}
.balok-svg{display:block;width:100%;background:color-mix(in srgb,var(--soft) 45%,transparent);border:1px solid var(--tepi);border-radius:16px;margin:6px 0 14px;padding:6px 0}
.step-box{margin-top:8px;background:color-mix(in srgb,var(--soft) 50%,transparent);border:1px solid var(--tepi);border-radius:16px;padding:4px 14px 12px}
.mk-nilai-list{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.mk-nilai-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:color-mix(in srgb,var(--soft) 65%,transparent);border:1px solid var(--tepi);border-left:4px solid var(--c);color:var(--text);box-shadow:none;border-radius:14px;padding:10px 12px;margin:0;text-align:left;width:100%}
.mk-nilai-row.aktif{border-color:var(--c);background:color-mix(in srgb,var(--c) 16%,var(--soft))}
.mk-nilai-left{display:inline-flex;align-items:center;gap:8px}.mk-nilai-left b{font-size:14px}
.mk-nilai-tag{font:700 12px 'JetBrains Mono',monospace;padding:4px 9px;border-radius:99px;background:var(--card);border:1px solid var(--tepi)}
.mk-nilai-tag.ok{color:#22c55e;border-color:#22c55e66;background:#22c55e1a}
.mk-nilai-tag.mid{color:#38bdf8;border-color:#38bdf866;background:#38bdf81a}
.mk-nilai-tag.warn{color:#fb923c;border-color:#fb923c66;background:#fb923c1a}
.mk-nilai-tag.err{color:#ff6a4d;border-color:#ff6a4d66;background:#ff6a4d1a}
.mk-nilai-tag.belum{opacity:.68}
.fokus-controls{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.fokus-bars{margin-top:16px;padding-top:12px;border-top:1px solid var(--tepi)}.fokus-bars h3{margin-bottom:10px}
.fokus-bars .rekap span{display:inline-flex;align-items:center;gap:6px}

@media(max-width:700px){
  .matkul-row{gap:8px}
  .matkul-main{flex-direction:column;align-items:flex-start;gap:6px;padding:8px 6px 8px 10px}
  .matkul-kode{font-size:11px;padding:3px 7px}
  .matkul-info b{font-size:15px}
  .matkul-info small{font-size:12px}
  .matkul-kanan{gap:6px}
  .mk-box{min-width:54px;padding:6px;border-radius:12px}
  .mk-box b{font-size:16px}
  .mk-box span{font-size:10px}
  .materi-item{padding:4px 6px 4px 4px}
  .materi-item .row{padding:8px 10px}
  .materi-item .link{padding:6px 10px}
  .preset-row button{width:auto}
  .quiz-actions button{flex:1}
  .mk-nilai-row{flex-direction:column;align-items:flex-start}
}
`
