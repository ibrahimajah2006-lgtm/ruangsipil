import { useEffect, useMemo, useRef, useState } from 'react'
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
  const [v, set] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? init } catch { return init } })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)) }, [key, v])
  return [v, set]
}
const day = (d = new Date()) => d.toLocaleDateString('en-CA')
const daysLeft = d => Math.round((new Date(d) - new Date(day())) / 864e5)

const MATKUL = [['Ilmu Bumi','IBM','#E07A5F'],['Fisika','FIS','#38BDF8'],['MTK 1','MTK','#A78BFA'],['Menggambar Bangunan','MGB','#2DD4BF'],['Kemanusiaan dan Keimanan','KDK','#D6C7AE'],['Statika','STK','#FB923C'],['Kimia','KIM','#22C55E']]
const find = n => MATKUL.find(m => m[0] === n) || ['Umum', 'UMM', '#8B98B1']
const Badge = ({ mk }) => { const [, k, c] = find(mk); return <span className="badge" style={{ background: c + '1f', borderColor: c + '55' }}><i style={{ background: c }} />{k}</span> }
const Pilih = ({ value, onChange }) => <select aria-label="Mata kuliah" value={value} onChange={e => onChange(e.target.value)}>{[...MATKUL.map(m => m[0]), 'Umum'].map(n => <option key={n}>{n}</option>)}</select>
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

const BANK = [
  ['Manakah yang merupakan besaran skalar?', ['Usaha', 'Gaya', 'Perpindahan'], 'Usaha dan energi adalah skalar, gaya adalah vektor.'],
  ['Resultan 6 N dan 8 N yang tegak lurus?', ['10 N', '14 N', '2 N'], '√(6² + 8²) = 10 N, bukan dijumlah biasa.'],
  ['Dua gaya 10 N mengapit 60°. Resultannya?', ['10√3 N', '20 N', '10 N'], '√(100 + 100 + 200·cos 60°) = √300.'],
  ['(4i + 2j) + (3i + 6j) = ?', ['7i + 8j', '12i + 12j', '15'], 'Jumlahkan komponen sejenis.'],
  ['Hasil k × i adalah?', ['j', '−j', 'k'], 'Ikuti siklus i → j → k → i.'],
  ['Dimensi daya?', ['[M][L]²[T]⁻³', '[M][L]²[T]⁻²', '[M][L][T]⁻¹'], 'Daya = energi per waktu.'],
  ['Momen maksimum balok sederhana dengan beban merata q?', ['qL²/8', 'qL²/2', 'qL/4'], 'Di tengah bentang, M = qL²/8.'],
  ['Momen maksimum balok sederhana dengan beban P di tengah?', ['PL/4', 'PL/8', 'PL/2'], 'Reaksi P/2 dikali lengan L/2.'],
  ['Kuat tekan beton f’c umumnya diacu pada umur?', ['28 hari', '7 hari', '90 hari'], 'Umur standar pengujian adalah 28 hari.'],
  ['Uji slump digunakan untuk mengukur?', ['Kelecakan beton segar', 'Kuat tarik', 'Kadar udara'], 'Slump menunjukkan workability.'],
  ['Jumlah reaksi pada tumpuan jepit (2D)?', ['3', '1', '2'], 'Gaya horizontal, vertikal, dan momen.'],
  ['Modulus elastisitas baja tulangan menurut SNI?', ['200.000 MPa', '20.000 MPa', '2.000 MPa'], 'Es = 200.000 MPa.'],
  ['Kadar air tanah didefinisikan sebagai?', ['Berat air / berat butiran kering', 'Berat air / berat total', 'Volume air / volume pori'], 'w = Ww/Ws × 100%.'],
  ['Tekanan hidrostatis pada kedalaman h?', ['ρgh', 'ρg/h', 'ρh²'], 'Tekanan naik linear terhadap kedalaman.'],
  ['Persamaan debit aliran?', ['Q = A·v', 'Q = A/v', 'Q = v/A'], 'Luas penampang dikali kecepatan.'],
].map(([q, o, e]) => ({ q, o, a: o[0], e }))
const shuffle = a => [...a].sort(() => Math.random() - 0.5)

function Quiz({ cards, onDone, onPoint }) {
  const [list] = useState(() => shuffle([...BANK, ...cards.map(c => ({ q: c.q, a: c.a, e: c.a, open: true }))]).slice(0, 3)
    .map(x => ({ ...x, o: x.open ? [] : shuffle(x.o) })))
  const [i, setI] = useState(0), [pick, setPick] = useState(null)
  const x = list[i]
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onDone() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onDone])
  const answer = v => { setPick(v); if (v === x.a) onPoint(10) }
  const next = () => { setPick(null); i + 1 < list.length ? setI(i + 1) : onDone() }
  return <div className="gate" role="dialog" aria-modal="true" aria-label="Daily Warmup"><div className="sheet">
    <h1>Daily Warmup</h1><p>Soal {i + 1} dari {list.length}</p><h2>{x.q}</h2>
    {x.open
      ? pick === null ? <button onClick={() => setPick('open')}>Lihat jawaban</button> : null
      : x.o.map(o => <button key={o} disabled={pick !== null} onClick={() => answer(o)}
          className={'opt ' + (pick && o === x.a ? 'right' : pick === o ? 'wrong' : '')}>{o}</button>)}
    {pick !== null && <><p>{x.e}</p>{x.open
      ? <><button onClick={next}>Belum ingat +0</button><button onClick={() => { onPoint(10); next() }}>Ingat +10</button></>
      : <button onClick={next}>{i + 1 < list.length ? 'Soal berikutnya' : 'Selesai'}</button>}</>}
    <button className="link" onClick={onDone}>Tutup</button>
  </div></div>
}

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
      await db('readwrite', s => s.put({ id: crypto.randomUUID(), name: file.name, mk, topik: topik.trim() || 'Lainnya', pages, file }))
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

/* ---------- Kartu (Spaced Repetition + Kebut + Active Recall) ---------- */
const TIPE_KARTU = [['Konsep', '#38bdf8'], ['Rumus', '#a78bfa'], ['Jebakan', '#fb923c']]
const SIMBOL_SIPIL = ['²', '³', '√', 'θ', 'σ', 'ρ', 'α', 'Δ', '×', '÷', '≤', '≥', '°', '−']
const BANK_META = [
  ['Fisika', 'Konsep'], ['Fisika', 'Rumus'], ['Fisika', 'Rumus'], ['Fisika', 'Rumus'], ['Fisika', 'Konsep'],
  ['Fisika', 'Rumus'], ['Statika', 'Rumus'], ['Statika', 'Rumus'], ['Umum', 'Konsep'], ['Umum', 'Konsep'],
  ['Statika', 'Konsep'], ['Statika', 'Rumus'], ['Ilmu Bumi', 'Rumus'], ['Fisika', 'Rumus'], ['Fisika', 'Rumus'],
]
const tipeInfo = t => TIPE_KARTU.find(x => x[0].toLowerCase() === String(t || '').trim().toLowerCase()) || TIPE_KARTU[0]
const makeId = (i = 0) => (typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`)
const normKartu = s => String(s || '').toLowerCase().normalize('NFKC')
  .replace(/[−–—]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/×/g, 'x')
  .replace(/\s+/g, ' ').trim()
const normCompact = s => normKartu(s).replace(/,/g, '.').replace(/\s+/g, '')
const STOP_ID = new Set(['yang', 'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'adalah', 'atau', 'dengan', 'ini', 'itu'])

function cekKetik(jawab, target) {
  const j = normKartu(jawab), t = normKartu(target)
  if (!j) return 'kosong'
  if (normCompact(j) === normCompact(t)) return 'tepat'
  const numJ = j.replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/g) || []
  const numT = t.replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/g) || []
  const numsOk = numT.every(n => numJ.includes(n))
  const toksT = t.split(/[\s,.;:()/=]+/).filter(w => w.length >= 2 && !STOP_ID.has(w))
  if (!toksT.length) return numsOk && numT.length ? 'mirip' : 'beda'
  const ratio = toksT.filter(w => j.includes(w)).length / toksT.length
  if (numsOk && ratio >= 0.7) return 'mirip'
  if (numT.length === 0 && ratio >= 0.85) return 'mirip'
  return 'beda'
}

function parseBulk(raw, defaultMk, defaultTipe, existingNormSet, skipDup) {
  const ok = [], dup = [], bad = []
  const seen = new Set(existingNormSet)
  raw.split(/\r?\n/).forEach((line, idx) => {
    const trimmed = line.trim()
    if (!trimmed) return
    const parts = (trimmed.includes('\t') ? trimmed.split('\t') : trimmed.split('|')).map(x => x.trim())
    if (parts.length < 2 || !parts[0] || !parts[1]) { bad.push(idx + 1); return }
    const key = normKartu(parts[0])
    if (skipDup && seen.has(key)) { dup.push(idx + 1); return }
    seen.add(key)
    const rawTipe = parts[3] ? TIPE_KARTU.find(x => x[0].toLowerCase() === parts[3].toLowerCase())?.[0] : ''
    ok.push({ q: parts[0], a: parts[1], hint: parts[2] || '', mk: defaultMk, tipe: rawTipe || defaultTipe })
  })
  return { ok, dup, bad }
}

const labelDue = d => {
  const n = daysLeft(d)
  if (n < 0) return 'Terlambat'
  if (n === 0) return 'Hari ini'
  if (n === 1) return 'Besok'
  return `${n} hari lagi`
}

function Kartu({ cards, setCards, onPoint, f, setF }) {
  const [mode, setMode] = useState('jadwal') // 'jadwal' | 'kebut' | 'lapses'
  const [format, setFormat] = useState('flip') // 'flip' | 'ketik' | 'pg'
  const [tipeF, setTipeF] = useState('Semua')

  const [show, setShow] = useState(0)
  const [typed, setTyped] = useState('')
  const [typedRes, setTypedRes] = useState(null)
  const [pgPick, setPgPick] = useState(null)
  const [deferred, setDeferred] = useState([])
  const [sessionQueue, setSessionQueue] = useState([])
  const [sessionTotal, setSessionTotal] = useState(0)
  const [sessionDoneCount, setSessionDoneCount] = useState(0)
  const [sessionMissed, setSessionMissed] = useState([])
  const [sessionFinished, setSessionFinished] = useState(false)
  const [lastAction, setLastAction] = useState(null)
  const [statusMsg, setStatusMsg] = useState('')

  const [formTab, setFormTab] = useState('satu') // 'satu' | 'bulk'
  const [q, setQ] = useState(''), [a, setA] = useState(''), [hint, setHint] = useState('')
  const [mk, setMk] = useState(f === 'Semua' ? 'Fisika' : f)
  const [tipe, setTipe] = useState('Konsep')
  const [edit, setEdit] = useState(null)

  const [bulkRaw, setBulkRaw] = useState('')
  const [bulkMk, setBulkMk] = useState(f === 'Semua' ? 'Fisika' : f)
  const [bulkTipe, setBulkTipe] = useState('Konsep')
  const [skipDup, setSkipDup] = useState(true)
  const [cariKartu, setCariKartu] = useState('')

  const form = useRef(null), qRef = useRef(null), aRef = useRef(null), hRef = useRef(null), activeField = useRef('a')
  const keyRef = useRef(null)

  const resetCardUI = () => { setShow(0); setTyped(''); setTypedRes(null); setPgPick(null) }
  const cocokKartu = (x, curF = f, curTipe = tipeF) =>
    cocok(curF, x.mk) && (curTipe === 'Semua' || tipeInfo(x.tipe)[0] === curTipe)

  useEffect(() => {
    if (f !== 'Semua' && !edit) { setMk(f); setBulkMk(f) }
  }, [f, edit])

  const isPractice = mode !== 'jadwal'
  const dueAll = cards.filter(x => x.due <= day() && cocokKartu(x))
  const poolKebut = cards.filter(x => cocokKartu(x))
  const poolLapses = cards.filter(x => cocokKartu(x) && (x.lapses || 0) > 0)

  const freshDue = dueAll.filter(x => !deferred.includes(x.id))
  const deferredDue = deferred.map(id => dueAll.find(x => x.id === id)).filter(Boolean)
  const activeQueue = sessionQueue.filter(id => cards.some(x => x.id === id))
  const c = isPractice
    ? (sessionFinished ? null : cards.find(x => x.id === activeQueue[0]) || null)
    : (freshDue[0] || deferredDue[0] || null)
  const isDeferredCurrent = !isPractice && freshDue.length === 0 && deferredDue.length > 0

  const startRound = (targetMode, customIds = null, curF = f, curTipe = tipeF) => {
    const pool = cards.filter(x =>
      cocokKartu(x, curF, curTipe) &&
      (targetMode !== 'lapses' || (x.lapses || 0) > 0)
    )
    const ids = customIds
      ? customIds.filter(id => cards.some(x => x.id === id))
      : targetMode === 'lapses'
        ? [...pool].sort((a, b) => (b.lapses || 0) - (a.lapses || 0)).map(x => x.id)
        : shuffle(pool.map(x => x.id))
    setSessionQueue(ids)
    setSessionTotal(ids.length)
    setSessionDoneCount(0)
    setSessionMissed([])
    setSessionFinished(false)
    setLastAction(null)
    resetCardUI()
  }

  const gantiMode = m => {
    setMode(m); setStatusMsg('')
    if (m === 'jadwal') { setLastAction(null); resetCardUI() }
    else startRound(m)
  }
  const gantiFilterMk = v => {
    setF(v); resetCardUI(); setLastAction(null)
    if (isPractice) startRound(mode, null, v, tipeF)
  }
  const gantiFilterTipe = v => {
    setTipeF(v); resetCardUI(); setLastAction(null)
    if (isPractice) startRound(mode, null, f, v)
  }

  const pgOpts = useMemo(() => {
    if (!c || format !== 'pg') return []
    const curKey = normCompact(c.a)
    const seen = new Set([curKey])
    const sameBoth = [], sameMk = [], others = []
    const cTipe = tipeInfo(c.tipe)[0]
    for (const x of cards) {
      if (x.id === c.id) continue
      const k = normCompact(x.a)
      if (!k || seen.has(k)) continue
      seen.add(k)
      const sameM = find(x.mk)[0] === find(c.mk)[0]
      const sameT = tipeInfo(x.tipe)[0] === cTipe
      if (sameM && sameT) sameBoth.push(x.a)
      else if (sameM) sameMk.push(x.a)
      else others.push(x.a)
    }
    const distractors = [...shuffle(sameBoth), ...shuffle(sameMk), ...shuffle(others)].slice(0, 3)
    return shuffle([c.a, ...distractors])
  }, [c?.id, c?.a, format])

  const grade = (g, xp = 0) => {
    if (!c) return
    document.activeElement?.blur?.()
    if (!isPractice) {
      const box = [0, Math.max(1, c.box || 0), Math.min((c.box || 0) + 1, 5), Math.min((c.box || 0) + 2, 5)][g]
      const d = new Date()
      d.setDate(d.getDate() + (g === 0 ? 0 : g === 1 ? 1 : [0, 1, 3, 7, 14, 30][box]))
      const updated = { ...c, box, due: day(d), lapses: g === 0 ? (c.lapses || 0) + 1 : (c.lapses || 0) }
      setLastAction({ prevMode: 'jadwal', prevCard: c, prevXp: xp, prevDeferred: deferred })
      setCards(old => old.map(x => x.id === c.id ? updated : x))
      setDeferred(old => g === 0 ? [...old.filter(id => id !== c.id), c.id] : old.filter(id => id !== c.id))
      if (xp > 0) onPoint(xp)
      setStatusMsg(g === 0 ? 'Masuk antrean ulang sesi ini (Salah +1).' : '')
    } else {
      setLastAction({
        prevMode: mode, prevQueue: sessionQueue, prevMissed: sessionMissed,
        prevDoneCount: sessionDoneCount, prevFinished: sessionFinished, prevXp: 0,
      })
      const nextQueue = activeQueue.slice(1)
      if (g <= 1) setSessionMissed(old => old.includes(c.id) ? old : [...old, c.id])
      setSessionQueue(nextQueue)
      setSessionDoneCount(n => n + 1)
      if (!nextQueue.length) setSessionFinished(true)
      setStatusMsg('')
    }
    resetCardUI()
  }

  const undo = () => {
    if (!lastAction) return
    if (lastAction.prevMode === 'jadwal') {
      setCards(old => old.map(x => x.id === lastAction.prevCard.id ? lastAction.prevCard : x))
      setDeferred(lastAction.prevDeferred)
      if (lastAction.prevXp > 0) onPoint(-lastAction.prevXp)
    } else {
      setSessionQueue(lastAction.prevQueue)
      setSessionMissed(lastAction.prevMissed)
      setSessionDoneCount(lastAction.prevDoneCount)
      setSessionFinished(lastAction.prevFinished)
    }
    setLastAction(null); setStatusMsg('Penilaian terakhir dibatalkan.'); resetCardUI()
  }

  const cekJawaban = e => {
    e?.preventDefault()
    if (!c) return
    setTypedRes(cekKetik(typed, c.a))
    setShow(2)
  }

  keyRef.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (document.querySelector('.app[inert]')) return
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return
    const k = e.key.toLowerCase()
    if (k === 'u' && lastAction) { e.preventDefault(); undo(); return }
    if (!c || (isPractice && sessionFinished)) return
    if (e.code === 'Space' && show < 2 && format === 'flip') { e.preventDefault(); setShow(2); return }
    if (k === 'h' && show < 2 && format !== 'pg') { e.preventDefault(); setShow(s => s === 1 ? 0 : 1); return }
    if (show === 2 && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault()
      const xpArr = [0, 2, 5, 10]
      grade(Number(e.key) - 1, isPractice ? 0 : xpArr[Number(e.key) - 1])
    }
  }
  useEffect(() => {
    const fn = e => keyRef.current?.(e)
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])

  const sisipSimbol = sym => {
    const field = activeField.current
    const ref = field === 'q' ? qRef : field === 'h' ? hRef : aRef
    const val = field === 'q' ? q : field === 'h' ? hint : a
    const setter = field === 'q' ? setQ : field === 'h' ? setHint : setA
    const el = ref.current
    if (!el) { setter(val + sym); return }
    const start = el.selectionStart ?? val.length, end = el.selectionEnd ?? val.length
    setter(val.slice(0, start) + sym + val.slice(end))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + sym.length, start + sym.length) })
  }

  const kosong = () => { setQ(''); setA(''); setHint(''); setEdit(null) }
  const simpan = () => {
    const isi = { q: q.trim(), a: a.trim(), hint: hint.trim(), mk, tipe }
    if (!isi.q || !isi.a) return
    setCards(old => edit
      ? old.map(x => x.id === edit ? { ...x, ...isi } : x)
      : [...old, { id: makeId(), ...isi, box: 0, due: day(), lapses: 0 }])
    setStatusMsg(edit ? 'Perubahan kartu disimpan.' : 'Kartu baru tersimpan.')
    kosong()
  }

  const existingNorm = useMemo(() => new Set(cards.map(x => normKartu(x.q))), [cards])
  const parsedBulk = useMemo(
    () => parseBulk(bulkRaw, bulkMk, bulkTipe, existingNorm, skipDup),
    [bulkRaw, bulkMk, bulkTipe, existingNorm, skipDup]
  )
  const imporBulk = () => {
    if (!parsedBulk.ok.length) return
    const baru = parsedBulk.ok.map((item, i) => ({
      id: makeId(i), ...item, box: 0, due: day(), lapses: 0,
    }))
    setCards(old => [...old, ...baru])
    setBulkRaw('')
    setStatusMsg(`${baru.length} kartu berhasil diimpor${parsedBulk.dup.length ? ` (${parsedBulk.dup.length} duplikat dilewati)` : ''}.`)
  }
  const muatStarter = () => {
    const seen = new Set(cards.map(x => normKartu(x.q)))
    const baru = BANK.map((item, i) => {
      const [bMk, bTipe] = BANK_META[i] || ['Umum', 'Konsep']
      return { id: makeId(i), q: item.q, a: item.a, hint: item.e, mk: bMk, tipe: bTipe, box: 0, due: day(), lapses: 0 }
    }).filter(x => {
      const k = normKartu(x.q)
      if (seen.has(k)) return false
      seen.add(k); return true
    })
    if (!baru.length) { setStatusMsg('Semua 15 kartu contoh sudah ada di dek kamu.'); return }
    setCards(old => [...old, ...baru])
    setStatusMsg(`${baru.length} kartu contoh (Fisika, Statika, Ilmu Bumi, Umum) ditambahkan.`)
  }

  const totalLapsesAll = cards.filter(x => (x.lapses || 0) > 0).length
  const termCari = cariKartu.trim().toLowerCase()
  const listKelola = cards
    .filter(x => cocokKartu(x) && (!termCari || x.q.toLowerCase().includes(termCari) || x.a.toLowerCase().includes(termCari) || (x.hint || '').toLowerCase().includes(termCari)))
    .sort((a, b) => (b.lapses || 0) - (a.lapses || 0))

  const ratingDef = isPractice
    ? [['Ulangi', 0], ['Ragu', 0], ['Paham', 0], ['Mantap', 0]]
    : [['Ulang', 0], ['Ragu', 2], ['Paham', 5], ['Hafal', 10]]
  const suggestIdx = format === 'ketik' && typedRes === 'tepat' ? 3
    : format === 'ketik' && typedRes === 'beda' ? 0
    : format === 'pg' && pgPick !== null ? (pgPick === c?.a ? 2 : 0) : -1

  return <>
    <Chips value={f} onChange={gantiFilterMk} />
    <section className="kartu-review">
      <div className="kartu-top">
        <div className="kartu-modes" role="group" aria-label="Mode belajar kartu">
          <button type="button" aria-pressed={mode === 'jadwal'} onClick={() => gantiMode('jadwal')}>Jadwal ({dueAll.length})</button>
          <button type="button" aria-pressed={mode === 'kebut'} onClick={() => gantiMode('kebut')}>Kebut Ujian ({poolKebut.length})</button>
          <button type="button" aria-pressed={mode === 'lapses'} onClick={() => gantiMode('lapses')}>Rawan Salah ({poolLapses.length})</button>
        </div>
        {lastAction && <button type="button" className="matkul-reset" onClick={undo}>↶ Undo</button>}
      </div>

      <div className="kartu-subbar">
        <div className="kartu-chips" role="group" aria-label="Format latihan">
          {[['flip', 'Flip'], ['ketik', 'Ketik'], ['pg', 'Pilihan ganda']].map(([v, label]) =>
            <button type="button" key={v} aria-pressed={format === v} onClick={() => { setFormat(v); resetCardUI() }}>{label}</button>)}
        </div>
        <div className="kartu-chips" role="group" aria-label="Filter tipe kartu">
          {['Semua', ...TIPE_KARTU.map(x => x[0])].map(t =>
            <button type="button" key={t} aria-pressed={tipeF === t} onClick={() => gantiFilterTipe(t)}>{t}</button>)}
        </div>
      </div>

      <div className="kartu-status-row">
        <span>
          {mode === 'jadwal'
            ? `Ulangan hari ini: ${dueAll.length} kartu${deferredDue.length ? ` (${deferredDue.length} di antrean ulang)` : ''}`
            : `${mode === 'kebut' ? 'Mode Kebut' : 'Rawan Salah'} · jadwal asli tidak berubah (${sessionDoneCount}/${sessionTotal})`}
        </span>
        {isPractice && sessionTotal > 0 && <div className="meter kartu-prog"><i style={{ width: Math.min(100, sessionDoneCount / sessionTotal * 100) + '%' }} /></div>}
      </div>

      {statusMsg && <p className="kartu-msg" role="status">{statusMsg}</p>}

      {isPractice && sessionFinished && sessionTotal > 0 ? (
        <div className="kartu-selesai">
          <h3>Putaran selesai</h3>
          <p>{sessionTotal - sessionMissed.length} mantap · {sessionMissed.length} perlu diulang · jadwal spaced repetition kamu tetap aman.</p>
          <div className="kartu-selesai-aksi">
            {sessionMissed.length > 0 && <button type="button" onClick={() => startRound(mode, sessionMissed)}>Ulangi {sessionMissed.length} yang belum mantap</button>}
            <button type="button" className="matkul-reset" onClick={() => startRound(mode)}>Acak ulang semua</button>
          </div>
        </div>
      ) : c ? (
        <div className="flash kartu-face" key={c.id + '-' + mode + '-' + format}>
          <div className="kartu-meta">
            <Badge mk={c.mk} />
            <span className="tipe-pill" style={{ '--tc': tipeInfo(c.tipe)[1] }}>{tipeInfo(c.tipe)[0]}</span>
            <span className="kartu-box">Kotak {c.box || 0}/5</span>
            {(c.lapses || 0) > 0 && <span className="kartu-lapse">Salah {c.lapses}×</span>}
            {isDeferredCurrent && <span className="kartu-defer">Mengulang yang tadi lupa</span>}
          </div>

          <h3 className="kartu-q">{c.q}</h3>

          {show === 1 && <p className="kartu-hint-box"><b>Hint:</b> {c.hint || 'Belum ada hint untuk kartu ini.'}</p>}

          {format === 'ketik' && show < 2 && (
            <form className="ketik-form" onSubmit={cekJawaban}>
              <textarea
                rows={2}
                placeholder="Ketik jawaban / rumus singkatmu dulu…"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); cekJawaban() } }}
              />
              <div className="kartu-aksi-bar">
                <button type="submit">Cek jawaban</button>
                <button type="button" className="matkul-reset" onClick={() => setShow(s => s === 1 ? 0 : 1)}>{show === 1 ? 'Tutup hint' : 'Hint'}</button>
                <button type="button" className="matkul-reset" onClick={() => { setTypedRes(null); setShow(2) }}>Lihat jawaban</button>
              </div>
            </form>
          )}

          {format === 'pg' && show < 2 && (
            pgOpts.length >= 2 ? (
              <div className="pg-list">
                {pgOpts.map(opt => (
                  <button type="button" key={opt} className="opt pg-opt" onClick={() => { setPgPick(opt); setShow(2) }}>{opt}</button>
                ))}
              </div>
            ) : (
              <p className="kartu-hint-box">Butuh minimal 2 kartu dengan jawaban berbeda untuk Pilihan Ganda. Pakai mode Flip dulu ya.</p>
            )
          )}

          {format === 'flip' && show < 2 && (
            <div className="kartu-aksi-bar">
              <button type="button" className="matkul-reset" onClick={() => setShow(s => s === 1 ? 0 : 1)}>{show === 1 ? 'Tutup hint' : 'Lihat hint'}</button>
              <button type="button" onClick={() => setShow(2)}>Lihat jawaban</button>
            </div>
          )}

          {show === 2 && (
            <>
              {format === 'ketik' && typedRes && typedRes !== 'kosong' && (
                <div className={'ketik-cek ' + typedRes}>
                  <b>{typedRes === 'tepat' ? 'Tepat!' : typedRes === 'mirip' ? 'Hampir tepat — cek lagi detail & satuannya.' : 'Belum pas — bandingkan dengan jawaban asli.'}</b>
                  <span>Jawabanmu: {typed}</span>
                </div>
              )}
              {format === 'pg' && pgPick !== null && (
                <div className="pg-list">
                  {pgOpts.map(opt => (
                    <button type="button" key={opt} disabled className={'opt pg-opt ' + (opt === c.a ? 'right' : opt === pgPick ? 'wrong' : '')}>{opt}</button>
                  ))}
                </div>
              )}
              <div className="kartu-ans-box">
                <small>Jawaban</small>
                <p className="kartu-a">{c.a}</p>
                {c.hint && <p className="kartu-exp">{c.hint}</p>}
              </div>
              <div className="nilai-grid">
                {ratingDef.map(([label, xp], g) => (
                  <button
                    type="button"
                    key={label}
                    className={`nilai-btn n${g}` + (suggestIdx === g ? ' saran' : '')}
                    onClick={() => grade(g, xp)}
                  >
                    <b>{label}</b>
                    <span>{isPractice ? `(${g + 1})` : `+${xp} XP`}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="kbd-hint"><small>Shortcut: <code>Space</code> buka jawaban · <code>H</code> hint · <code>1–4</code> nilai · <code>U</code> undo</small></p>
        </div>
      ) : (
        <div className="kartu-kosong">
          <p>{
            mode === 'lapses'
              ? (totalLapsesAll === 0 ? 'Belum ada kartu yang tercatat salah. Nanti kartu yang pernah ditekan Ulang otomatis terkumpul di sini.' : 'Tidak ada kartu rawan salah di filter ini.')
              : mode === 'kebut'
                ? 'Belum ada kartu di filter ini.'
                : cards.length === 0
                  ? 'Dek kartu masih kosong. Tambah kartu lewat Bulk Import atau muat 15 kartu contoh di bawah.'
                  : 'Tidak ada kartu yang jatuh tempo hari ini.'
          }</p>
          {cards.length === 0 && <button type="button" onClick={muatStarter}>Muat 15 kartu contoh</button>}
          {mode === 'jadwal' && poolKebut.length > 0 && <button type="button" className="matkul-reset" onClick={() => gantiMode('kebut')}>Latihan bebas di Mode Kebut ({poolKebut.length})</button>}
        </div>
      )}
    </section>

    <section ref={form}>
      <div className="kartu-form-head">
        <h2>{edit ? 'Edit kartu' : 'Tambah kartu'}</h2>
        <div className="kartu-chips">
          <button type="button" aria-pressed={formTab === 'satu'} onClick={() => setFormTab('satu')}>Satu per satu</button>
          <button type="button" aria-pressed={formTab === 'bulk'} onClick={() => { kosong(); setFormTab('bulk') }}>Bulk Import</button>
        </div>
      </div>

      {formTab === 'satu' ? (
        <>
          <div className="kartu-select-row">
            <Pilih value={mk} onChange={setMk} />
            <select aria-label="Tipe kartu" value={tipe} onChange={e => setTipe(e.target.value)}>
              {TIPE_KARTU.map(([n]) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <div className="simbol-bar" aria-label="Sisipkan simbol cepat">
            {SIMBOL_SIPIL.map(sym => (
              <button type="button" key={sym} onMouseDown={e => e.preventDefault()} onClick={() => sisipSimbol(sym)}>{sym}</button>
            ))}
          </div>
          <textarea ref={qRef} rows={2} placeholder="Pertanyaan (boleh beberapa baris)" value={q} onFocus={() => { activeField.current = 'q' }} onChange={e => setQ(e.target.value)} />
          <textarea ref={aRef} rows={3} placeholder="Jawaban / rumus / syarat berlaku" value={a} onFocus={() => { activeField.current = 'a' }} onChange={e => setA(e.target.value)} />
          <textarea ref={hRef} rows={2} placeholder="Hint / analogi / jebakan (opsional)" value={hint} onFocus={() => { activeField.current = 'h' }} onChange={e => setHint(e.target.value)} />
          <div className="kartu-aksi-bar">
            <button type="button" onClick={simpan}>{edit ? 'Simpan perubahan' : 'Simpan kartu'}</button>
            {edit && <button type="button" className="matkul-reset" onClick={kosong}>Batal</button>}
          </div>
        </>
      ) : (
        <div className="bulk-wrap">
          <p className="bulk-help">Satu baris satu kartu — pisahkan dengan <code>|</code> atau Tab (bisa copy-paste langsung dari Sheets/Excel):<br /><code>Pertanyaan | Jawaban | Hint (opsional) | Tipe (Konsep/Rumus/Jebakan)</code></p>
          <div className="kartu-select-row">
            <Pilih value={bulkMk} onChange={setBulkMk} />
            <select aria-label="Tipe default bulk import" value={bulkTipe} onChange={e => setBulkTipe(e.target.value)}>
              {TIPE_KARTU.map(([n]) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <textarea
            rows={6}
            placeholder={'Momen maks balok sederhana beban merata? | qL²/8 | Berlaku di tengah bentang | Rumus\nArah momen negatif pada tumpuan jepit? | Tarik di serat atas | Cek konvensi tanda | Jebakan'}
            value={bulkRaw}
            onChange={e => setBulkRaw(e.target.value)}
          />
          <label className="bulk-check"><input type="checkbox" checked={skipDup} onChange={e => setSkipDup(e.target.checked)} /> Lewati pertanyaan yang sudah ada</label>
          {(parsedBulk.ok.length > 0 || parsedBulk.dup.length > 0 || parsedBulk.bad.length > 0) && (
            <p className="bulk-stat">
              Siap diimpor: <b>{parsedBulk.ok.length}</b> kartu
              {parsedBulk.dup.length > 0 && ` · ${parsedBulk.dup.length} duplikat`}
              {parsedBulk.bad.length > 0 && ` · baris tidak valid: ${parsedBulk.bad.join(', ')}`}
            </p>
          )}
          <div className="kartu-aksi-bar">
            <button type="button" disabled={!parsedBulk.ok.length} onClick={imporBulk}>Impor {parsedBulk.ok.length} kartu</button>
            <button type="button" className="matkul-reset" onClick={muatStarter}>Muat 15 kartu contoh</button>
          </div>
        </div>
      )}
    </section>

    <section>
      <details>
        <summary>Kelola kartu tersimpan ({listKelola.length}{listKelola.length !== cards.length ? ` dari ${cards.length}` : ''})</summary>
        <input className="kartu-cari" placeholder="Cari pertanyaan, jawaban, atau hint…" value={cariKartu} onChange={e => setCariKartu(e.target.value)} />
        {!listKelola.length && <p className="det-kosong">Tidak ada kartu yang cocok.</p>}
        <div className="kartu-list">{listKelola.map(x => (
          <div className="kartu-list-row" key={x.id}>
            <div className="row">
              <div className="kartu-meta">
                <Badge mk={x.mk} />
                <span className="tipe-pill" style={{ '--tc': tipeInfo(x.tipe)[1] }}>{tipeInfo(x.tipe)[0]}</span>
                <span className="kartu-box">Kotak {x.box || 0} · {labelDue(x.due)}</span>
                {(x.lapses || 0) > 0 && <span className="kartu-lapse">Salah {x.lapses}×</span>}
              </div>
              <b className="kartu-prev">{x.q}</b>
              <span className="kartu-prev">{x.a}</span>
            </div>
            <div className="kartu-list-aksi">
              <button type="button" className="link" onClick={() => {
                setFormTab('satu'); setEdit(x.id); setQ(x.q); setA(x.a); setHint(x.hint || '')
                setMk(x.mk || 'Umum'); setTipe(tipeInfo(x.tipe)[0])
                form.current?.scrollIntoView({ behavior: 'smooth' })
              }}>Edit</button>
              <button type="button" className="link" onClick={() => {
                if (confirm('Hapus kartu ini?')) {
                  setCards(old => old.filter(y => y.id !== x.id))
                  if (edit === x.id) kosong()
                }
              }}>Hapus</button>
            </div>
          </div>
        ))}</div>
      </details>
    </section>
  </>
}

function Balok() {
  const [L, setL] = useState(6), [P, setP] = useState(20), [a, setAa] = useState(3), [w, setW] = useState(5)
  const ubahL = v => { setL(v); setAa(old => Math.min(old, v)) }
  const Ra = P * (L - a) / L + w * L / 2, Rb = P + w * L - Ra
  const xs = [...Array.from({ length: 101 }, (_, i) => i * L / 100), ...(a > 0 && a < L ? [a, a + 1e-6] : [])].sort((m, n) => m - n)
  const V = x => Ra - w * x - (x > a || a === 0 ? P : 0), M = x => Ra * x - w * x * x / 2 - (x > a ? P * (x - a) : 0)
  const plot = (f, down, title) => {
    const vals = xs.map(f), hi = Math.max(...vals), lo = Math.min(...vals), max = Math.max(Math.abs(hi), Math.abs(lo)) || 1
    const tanda = v => (v > 0.005 ? '+' : v < -0.005 ? '−' : '') + Math.abs(v).toFixed(2)
    const pts = xs.map(x => `${x / L * 600},${80 + (down ? 1 : -1) * f(x) / max * 70}`).join(' ')
    return <><h3>{title}: maks {tanda(hi)}, min {tanda(lo)}</h3><svg viewBox="0 0 600 160"><line x1="0" y1="80" x2="600" y2="80" stroke="currentColor" />
      <polygon points={`0,80 ${pts} 600,80`} fill="#f5b80066" stroke="var(--grafik)" strokeWidth="2.5" /></svg></>
  }
  const slider = (label, v, set, min, max) => <label>{label}: <b>{v}</b><input type="range" min={min} max={max} step="0.5" value={v} onChange={e => set(+e.target.value)} /></label>
  return <section><h2>Lab balok sederhana</h2><p>Tebak dulu bentuk diagramnya, lalu geser beban untuk membuktikan.</p>
    {slider('Bentang L (m)', L, ubahL, 2, 12)}{slider('Beban terpusat P (kN)', P, setP, 0, 100)}
    {slider('Posisi P dari kiri (m)', a, setAa, 0, L)}{slider('Beban merata q (kN/m)', w, setW, 0, 30)}
    <p>Reaksi kiri <b>{Ra.toFixed(2)} kN</b>, reaksi kanan <b>{Rb.toFixed(2)} kN</b></p>
    {plot(V, false, 'Gaya lintang SFD (kN)')}{plot(M, true, 'Momen BMD (kNm)')}</section>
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
  const [sub, setSub] = useState('Vektor')
  return <><div className="filter">{['Vektor', 'Balok'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>Lab {t.toLowerCase()}</button>)}</div>{sub === 'Vektor' ? <Vektor /> : <Balok />}</>
}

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

/* ---------- To-Do Sticky Notes & Kalender Papan Bulan ---------- */
const NOTE_WARNA = [['Kuning', '#ffe970'], ['Pink', '#ffb3c7'], ['Biru', '#a8e6ff'], ['Hijau', '#c8f59a']]
const HARI_PEND = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const fmtTgl = s => parseYmd(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtPendek = s => parseYmd(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const warnaIdx = (t, i = 0) => Number.isInteger(t?.color) && t.color >= 0 && t.color < NOTE_WARNA.length ? t.color : Math.abs(i) % NOTE_WARNA.length
const labelHari = n => n < 0 ? 'Sudah lewat' : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : n + ' hari lagi'
const rotNote = id => ((Number(id) || 0) % 5 - 2) * 1.15

function Todo({ tasks, setTasks }) {
  const [list, setList] = useSaved('todos', [])
  const [text, setText] = useState(''), [date, setDate] = useState(''), [color, setColor] = useState(0)
  const [trayMode, setTrayMode] = useState('belum')
  const [bulanKal, setBulanKal] = useState(() => day().slice(0, 7))
  const [selected, setSelected] = useState(() => day())
  const [filterKal, setFilterKal] = useState('semua')
  const [quickText, setQuickText] = useState('')
  const [heldId, setHeldId] = useState(null)
  const [dragId, setDragId] = useState(null), [overDate, setOverDate] = useState('')
  const [terbang, setTerbang] = useState(null)
  const [baruTempel, setBaruTempel] = useState(null)
  const [flightTick, setFlightTick] = useState(0)

  const noteRefs = useRef({})
  const addBtnRef = useRef(null)
  const quickBtnRef = useRef(null)
  const kalRef = useRef(null)
  const pendingRef = useRef(null)
  const timersRef = useRef([])

  const jadwalkan = (fn, ms) => {
    const id = setTimeout(() => { timersRef.current = timersRef.current.filter(x => x !== id); fn() }, ms)
    timersRef.current.push(id)
  }
  useEffect(() => () => { timersRef.current.forEach(clearTimeout); timersRef.current = [] }, [])

  useEffect(() => {
    if (heldId === null) return
    const esc = e => { if (e.key === 'Escape') setHeldId(null) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [heldId])

  useEffect(() => {
    const p = pendingRef.current
    if (!p) return
    const raf = requestAnimationFrame(() => {
      const cell = kalRef.current?.querySelector(`[data-date="${p.targetDate}"]`)
      pendingRef.current = null
      if (!cell) return
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const toRect = cell.getBoundingClientRect()
      const offScreen = toRect.bottom < 0 || toRect.top > window.innerHeight
      if (reduce || p.direct || offScreen || !p.fromRect) {
        if (offScreen) cell.scrollIntoView({ behavior: 'smooth', block: 'center' })
        setBaruTempel({ date: p.targetDate, id: p.id, delay: false })
        jadwalkan(() => setBaruTempel(old => old?.id === p.id ? null : old), 760)
        return
      }
      const cw = 156, ch = 88
      const startL = p.fromRect.left + p.fromRect.width / 2 - cw / 2
      const startT = p.fromRect.top + p.fromRect.height / 2 - ch / 2
      const dx = (toRect.left + toRect.width / 2) - (startL + cw / 2)
      const dy = (toRect.top + toRect.height / 2) - (startT + ch / 2)
      const s = Math.max(0.26, Math.min(0.62, toRect.width / cw))
      setBaruTempel({ date: p.targetDate, id: p.id, delay: true })
      setTerbang({ key: p.id + '-' + Date.now(), text: p.text, warna: NOTE_WARNA[p.color][1], startL, startT, cw, ch, dx, dy, s })
      jadwalkan(() => setTerbang(null), 650)
      jadwalkan(() => setBaruTempel(old => old?.id === p.id ? null : old), 980)
    })
    return () => cancelAnimationFrame(raf)
  }, [bulanKal, flightTick])

  const luncurkan = (note, fromRect, targetDate, direct = false) => {
    const targetYM = targetDate.slice(0, 7)
    pendingRef.current = { id: note.id, text: note.text, color: warnaIdx(note, note.id), fromRect, targetDate, direct }
    setSelected(targetDate)
    if (bulanKal !== targetYM) setBulanKal(targetYM)
    setFlightTick(x => x + 1)
  }

  const add = e => {
    e?.preventDefault()
    const isi = text.trim()
    if (!isi) return
    const item = { id: Date.now(), text: isi, done: false, color, ...(date ? { date } : {}) }
    const rect = addBtnRef.current?.getBoundingClientRect()
    setList(old => [...old, item])
    setText('')
    setColor(c => (c + 1) % NOTE_WARNA.length)
    if (date) {
      luncurkan(item, rect, date)
      setDate('')
    }
  }

  const addDiTanggal = e => {
    e.preventDefault()
    const isi = quickText.trim()
    if (!isi) return
    const c = list.length % NOTE_WARNA.length
    const item = { id: Date.now(), text: isi, done: false, color: c, date: selected }
    const rect = quickBtnRef.current?.getBoundingClientRect()
    setList(old => [...old, item])
    setQuickText('')
    luncurkan(item, rect, selected)
  }

  const tempelKe = (id, targetDate, direct = false) => {
    const note = list.find(x => x.id === id)
    if (!note) return
    const rect = noteRefs.current[id]?.getBoundingClientRect() || null
    const updated = { ...note, date: targetDate }
    setList(old => old.map(x => x.id === id ? updated : x))
    setHeldId(null); setDragId(null); setOverDate('')
    luncurkan(updated, rect, targetDate, direct)
  }

  const lepasTanggal = id => setList(old => old.map(x => x.id === id ? { ...x, date: '' } : x))
  const toggleDone = id => setList(old => old.map(x => x.id === id ? { ...x, done: !x.done } : x))
  const hapusNote = id => { setList(old => old.filter(x => x.id !== id)); if (heldId === id) setHeldId(null) }
  const mulaiTempel = id => {
    if (heldId === id) { setHeldId(null); return }
    setHeldId(id)
    setTimeout(() => kalRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
  }
  const lompatKe = ds => { setSelected(ds); setBulanKal(ds.slice(0, 7)); kalRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }

  const done = list.filter(t => t.done)
  const unpinned = list.filter(t => !t.date)
  const trayList = trayMode === 'belum' ? unpinned : list
  const heldNote = list.find(x => x.id === heldId) || null

  const [ky, km] = bulanKal.split('-').map(Number)
  const firstDow = (new Date(ky, km - 1, 1).getDay() + 6) % 7
  const daysInMonth = new Date(ky, km, 0).getDate()
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7
  const selKal = Array.from({ length: totalCells }, (_, idx) => {
    const d = new Date(ky, km - 1, 1 - firstDow + idx)
    return { ds: ymd(d.getFullYear(), d.getMonth(), d.getDate()), num: d.getDate(), luar: d.getMonth() !== km - 1, akhir: idx % 7 >= 5 }
  })
  const geserBulan = delta => {
    const d = new Date(ky, km - 1 + delta, 1)
    setBulanKal(ymd(d.getFullYear(), d.getMonth(), 1).slice(0, 7))
  }
  const hariIni = day()

  const notesByDate = {}
  list.forEach((t, i) => {
    if (!t.date) return
    ;(notesByDate[t.date] ||= []).push({ ...t, _c: warnaIdx(t, i) })
  })
  const tasksByDate = {}
  tasks.forEach(t => {
    if (!t.date) return
    ;(tasksByDate[t.date] ||= []).push(t)
  })

  const noteBulan = list.filter(t => t.date?.startsWith(bulanKal))
  const taskBulan = tasks.filter(t => t.date?.startsWith(bulanKal))
  const noteBulanDone = noteBulan.filter(t => t.done).length
  const showNote = filterKal !== 'tugas', showTask = filterKal !== 'note'

  const tglAktif = [...new Set([
    ...(showNote ? noteBulan.map(t => t.date) : []),
    ...(showTask ? taskBulan.map(t => t.date) : []),
  ])].sort()

  const selNotes = notesByDate[selected] || []
  const selTasks = tasksByDate[selected] || []
  const selSisa = daysLeft(selected)

  const handleCellClick = ds => {
    if (heldId !== null) tempelKe(heldId, ds)
    else setSelected(ds)
  }

  return <>
    <section className="proyek">
      <div className="proyek-top">
        <div>
          <h2>Proyek hari ini</h2>
          <p>{list.length === 0 ? 'Tulis sticky note pertamamu, lalu tempel ke kalender.' : done.length === list.length ? 'Tembok selesai, mantap!' : `${done.length} dari ${list.length} bata terpasang · ${list.filter(t => t.date).length} ditempel di kalender`}</p>
        </div>
        {done.length > 0 && <button type="button" className="matkul-reset" onClick={() => { setList(list.filter(t => !t.done)); if (heldNote?.done) setHeldId(null) }}>Bersihkan selesai ({done.length})</button>}
      </div>
      <div className="tembok" aria-hidden="true">{list.map((t, i) => <i key={t.id} className={i < done.length ? 'isi' : ''} />)}</div>

      <form className="proyek-form" onSubmit={add}>
        <input className="proyek-input" placeholder="Tulis catatan, misal: kerjakan 5 soal reaksi tumpuan" value={text} onChange={e => setText(e.target.value)} />
        <input type="date" className="proyek-tgl" aria-label="Langsung tempel ke tanggal (opsional)" value={date} onChange={e => setDate(e.target.value)} />
        <div className="warna-pilih" role="group" aria-label="Pilih warna sticky note">
          {NOTE_WARNA.map(([nama, hex], idx) => <button type="button" key={nama} className={'warna-dot' + (color === idx ? ' on' : '')} style={{ '--note': hex }} aria-label={'Warna ' + nama} aria-pressed={color === idx} onClick={() => setColor(idx)} />)}
        </div>
        <button ref={addBtnRef} type="submit">{date ? 'Tambah & Tempel' : 'Tambah note'}</button>
      </form>

      <div className="meja-head">
        <h3>Meja catatan</h3>
        <div className="meja-tabs">
          <button type="button" aria-pressed={trayMode === 'belum'} onClick={() => setTrayMode('belum')}>Belum ditempel ({unpinned.length})</button>
          <button type="button" aria-pressed={trayMode === 'semua'} onClick={() => setTrayMode('semua')}>Semua ({list.length})</button>
        </div>
      </div>

      {trayList.length === 0
        ? <p className="meja-kosong">{trayMode === 'belum' && list.length > 0 ? 'Semua sticky note sudah tertempel rapi di kalender.' : 'Belum ada sticky note di meja. Tambah catatan di atas!'}</p>
        : <div className="tempel">{trayList.map((t, i) => {
            const cIdx = warnaIdx(t, i)
            const diangkat = heldId === t.id
            return <article
              key={t.id}
              ref={el => { if (el) noteRefs.current[t.id] = el; else delete noteRefs.current[t.id] }}
              className={'catatan' + (t.done ? ' beres' : '') + (diangkat ? ' diangkat' : '')}
              style={{ '--note': NOTE_WARNA[cIdx][1], '--rot': rotNote(t.id) + 'deg' }}
              draggable
              onDragStart={e => { setDragId(t.id); setHeldId(null); e.dataTransfer.setData('text/plain', String(t.id)); e.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => { setDragId(null); setOverDate('') }}
            >
              <button type="button" className="buang" aria-label={'Hapus: ' + t.text} onClick={() => hapusNote(t.id)}>✕</button>
              <p>{t.text}</p>
              {t.done && <em>SELESAI</em>}
              {t.date && <button type="button" className="pin-tgl" onClick={() => lompatKe(t.date)}>📌 {fmtPendek(t.date)}</button>}
              <div className="catatan-aksi">
                <button type="button" className="tempel-btn" aria-pressed={diangkat} onClick={() => mulaiTempel(t.id)}>{diangkat ? 'Batal' : t.date ? 'Pindah' : '📌 Tempel'}</button>
                <button type="button" className="cek" aria-pressed={t.done} onClick={() => toggleDone(t.id)}>{t.done ? '✓ Beres' : 'Selesai'}</button>
              </div>
            </article>
          })}</div>}
      <p className="meja-hint"><small>Tips: klik <b>📌 Tempel</b> lalu tap tanggal di kalender (atau seret langsung di laptop) untuk menempelkan sticky note.</small></p>
    </section>

    {heldNote && <div className="tempel-banner" role="status">
      <span>📌 Pilih tanggal di kalender untuk menempel: <b>{heldNote.text}</b></span>
      <button type="button" onClick={() => setHeldId(null)}>Batal</button>
    </div>}

    <section className="kal-sec" ref={kalRef}>
      <div className="kal-head">
        <div className="kal-bulan">
          <small>Papan Bulan</small>
          <h2>{BULAN_ID[km - 1]} <span>{ky}</span></h2>
        </div>
        <div className="kal-nav">
          <button type="button" aria-label="Bulan sebelumnya" onClick={() => geserBulan(-1)}>‹</button>
          <button type="button" className="kal-today" onClick={() => { setBulanKal(hariIni.slice(0, 7)); setSelected(hariIni) }}>Hari ini</button>
          <button type="button" aria-label="Bulan berikutnya" onClick={() => geserBulan(1)}>›</button>
        </div>
      </div>

      <div className="kal-meta">
        <div className="kal-stats">
          <span className="kal-stat"><b>{noteBulan.length}</b> sticky note</span>
          <span className="kal-stat"><b>{taskBulan.length}</b> tugas/ujian</span>
          <span className="kal-stat"><b>{noteBulanDone}</b> beres</span>
        </div>
        <div className="kal-filter" role="group" aria-label="Filter isi kalender">
          {[['semua', 'Semua'], ['note', 'Note'], ['tugas', 'Tugas']].map(([v, label]) =>
            <button type="button" key={v} aria-pressed={filterKal === v} onClick={() => setFilterKal(v)}>{label}</button>)}
        </div>
      </div>

      <div className="kal-hari" aria-hidden="true">{HARI_PEND.map((h, i) => <span key={h} className={i >= 5 ? 'akhir' : ''}>{h}</span>)}</div>
      <div className="kal-grid">
        {selKal.map(({ ds, num, luar, akhir }) => {
          const nList = showNote ? (notesByDate[ds] || []) : []
          const tList = showTask ? (tasksByDate[ds] || []) : []
          const total = nList.length + tList.length
          const isBaru = baruTempel?.date === ds
          const gabungan = [
            ...tList.map(t => ({ kind: 'task', item: t })),
            ...nList.map(n => ({ kind: 'note', item: n })),
          ]
          const maxShow = 2
          const sisa = gabungan.length - maxShow
          const doneCount = nList.filter(x => x.done).length
          const pct = total > 0 ? (nList.length > 0 ? doneCount / nList.length * 100 : 0) : 0
          return <div
            key={ds}
            role="button"
            tabIndex={0}
            data-date={ds}
            aria-label={`${fmtTgl(ds)}, ${nList.length} sticky note, ${tList.length} tugas`}
            aria-pressed={selected === ds}
            className={'kal-cell'
              + (luar ? ' luar' : '')
              + (akhir ? ' akhir' : '')
              + (ds === hariIni ? ' hari-ini' : '')
              + (selected === ds ? ' dipilih' : '')
              + (heldId !== null ? ' target' : '')
              + (overDate === ds ? ' drag-over' : '')
              + (isBaru ? ' baru-tempel' + (baruTempel.delay ? ' delay' : '') : '')}
            onClick={() => handleCellClick(ds)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCellClick(ds) } }}
            onDragOver={e => { e.preventDefault(); if (overDate !== ds) setOverDate(ds) }}
            onDragLeave={() => { if (overDate === ds) setOverDate('') }}
            onDrop={e => {
              e.preventDefault()
              const raw = Number(e.dataTransfer.getData('text/plain')) || dragId
              if (raw) tempelKe(raw, ds, true)
            }}
          >
            <div className="cal-top">
              <span className="cal-num">{num}</span>
              {sisa > 0 && <span className="cal-more">+{sisa}</span>}
            </div>
            <div className="cal-items">
              {gabungan.slice(0, maxShow).map(g => g.kind === 'task'
                ? <span key={'t' + g.item.id} className={'mini-task' + (daysLeft(g.item.date) <= 3 && daysLeft(g.item.date) >= 0 ? ' mendesak' : '')} style={{ '--c': find(g.item.mk)[2] }} title={`${find(g.item.mk)[1]}: ${g.item.name}`}>
                    <i>{find(g.item.mk)[1]}</i> <span>{g.item.name}</span>
                  </span>
                : <span
                    key={'n' + g.item.id}
                    draggable
                    onDragStart={e => { e.stopPropagation(); setDragId(g.item.id); setHeldId(null); e.dataTransfer.setData('text/plain', String(g.item.id)); e.dataTransfer.effectAllowed = 'move' }}
                    onDragEnd={e => { e.stopPropagation(); setDragId(null); setOverDate('') }}
                    className={'mini-note' + (g.item.done ? ' selesai' : '') + (isBaru && baruTempel?.id === g.item.id ? (baruTempel.delay ? ' baru-delay' : ' baru') : '')}
                    style={{ '--note': NOTE_WARNA[g.item._c][1], '--rot': rotNote(g.item.id) + 'deg' }}
                    title={g.item.text}
                  >{g.item.text}</span>
              )}
            </div>
            {total > 0 && <div className="cal-load" aria-hidden="true">
              <i className={tList.length > 0 && nList.length === 0 ? 'tugas-bar' : ''} style={{ width: (tList.length > 0 && doneCount === 0 ? Math.min(100, total * 35) : Math.max(25, pct)) + '%' }} />
            </div>}
          </div>
        })}
      </div>

      <div className="kal-legend" aria-hidden="true">
        <span><i className="lg-note" /> Sticky note To-Do</span>
        <span><i className="lg-task" /> Tugas/Ujian (dari Jadwal)</span>
        <span><i className="lg-today" /> Hari ini</span>
      </div>

      <div className="det-card">
        <div className="det-head">
          <div>
            <h3>{fmtTgl(selected)}</h3>
            <small>{selNotes.length} sticky note · {selTasks.length} tugas/ujian</small>
          </div>
          <span className={'det-badge' + (selSisa === 0 ? ' ini' : selSisa > 0 && selSisa <= 3 ? ' dekat' : '')}>{labelHari(selSisa)}</span>
        </div>

        {selTasks.length > 0 && <div className="det-group">
          <h4>Tugas &amp; Ujian</h4>
          {selTasks.map(t => <div className="det-task-row" style={{ '--c': find(t.mk)[2] }} key={t.id}>
            <div><b><Badge mk={t.mk} /> {t.name}</b></div>
            <div className="det-task-aksi">
              <button type="button" className="link" onClick={() => ics(t)}>Ke kalender</button>
              <button type="button" className="link" onClick={() => setTasks(tasks.filter(x => x.id !== t.id))}>Selesai</button>
            </div>
          </div>)}
        </div>}

        {selNotes.length > 0 && <div className="det-group">
          <h4>Sticky Note Tertempel</h4>
          <div className="det-notes">{selNotes.map((t, i) => <article
            key={t.id}
            ref={el => { if (el) noteRefs.current[t.id] = el; else delete noteRefs.current[t.id] }}
            className={'catatan det-note' + (t.done ? ' beres' : '') + (heldId === t.id ? ' diangkat' : '')}
            style={{ '--note': NOTE_WARNA[warnaIdx(t, i)][1], '--rot': rotNote(t.id) * 0.7 + 'deg' }}
          >
            <button type="button" className="buang" aria-label={'Hapus: ' + t.text} onClick={() => hapusNote(t.id)}>✕</button>
            <p>{t.text}</p>
            {t.done && <em>SELESAI</em>}
            <div className="catatan-aksi">
              <button type="button" className="cek" aria-pressed={t.done} onClick={() => toggleDone(t.id)}>{t.done ? '✓ Beres' : 'Selesai'}</button>
              <button type="button" className="tempel-btn" aria-pressed={heldId === t.id} onClick={() => mulaiTempel(t.id)}>{heldId === t.id ? 'Batal' : 'Pindah'}</button>
              <button type="button" className="lepas-btn" onClick={() => lepasTanggal(t.id)}>Lepas</button>
            </div>
          </article>)}</div>
        </div>}

        {!selNotes.length && !selTasks.length && <p className="det-kosong">Tanggal ini masih kosong — tempel sticky note baru di bawah atau pilih note dari meja di atas.</p>}

        <form className="det-form" onSubmit={addDiTanggal}>
          <input placeholder={`Tempel sticky note baru di ${fmtPendek(selected)}…`} value={quickText} onChange={e => setQuickText(e.target.value)} />
          <button ref={quickBtnRef} type="submit">📌 Tempel</button>
        </form>
      </div>

      <details className="agenda-bln">
        <summary>Daftar seluruh agenda {BULAN_ID[km - 1]} ({tglAktif.length} hari aktif)</summary>
        {tglAktif.length === 0
          ? <p className="det-kosong">Belum ada sticky note atau tugas di {BULAN_ID[km - 1]} {ky}.</p>
          : <div className="agenda-list">{tglAktif.map(ds => {
              const ns = showNote ? (notesByDate[ds] || []) : []
              const ts = showTask ? (tasksByDate[ds] || []) : []
              return <button type="button" key={ds} className={'agenda-row' + (selected === ds ? ' on' : '') + (ds === hariIni ? ' hari-ini' : '')} onClick={() => setSelected(ds)}>
                <span className="agenda-tgl"><b>{parseYmd(ds).getDate()}</b><small>{HARI_PEND[(parseYmd(ds).getDay() + 6) % 7]}</small></span>
                <span className="agenda-isi">
                  {ts.map(t => <span key={'t' + t.id} className="agenda-chip task" style={{ '--c': find(t.mk)[2] }}>{find(t.mk)[1]} · {t.name}</span>)}
                  {ns.map(n => <span key={'n' + n.id} className={'agenda-chip note' + (n.done ? ' selesai' : '')} style={{ '--note': NOTE_WARNA[n._c][1] }}>{n.text}</span>)}
                </span>
              </button>
            })}</div>}
      </details>
    </section>

    {terbang && <div
      key={terbang.key}
      className="note-terbang"
      aria-hidden="true"
      style={{
        left: terbang.startL + 'px',
        top: terbang.startT + 'px',
        width: terbang.cw + 'px',
        height: terbang.ch + 'px',
        '--note': terbang.warna,
        '--dx': terbang.dx + 'px',
        '--dy': terbang.dy + 'px',
        '--s': terbang.s,
      }}
    >
      <p>{terbang.text}</p>
    </div>}
  </>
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

function ToDo({ tasks, setTasks }) {
  const [sub, setSub] = useState('Proyek')
  return <><div className="filter">{['Proyek', 'Saku'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>{t}</button>)}</div>{sub === 'Proyek' ? <Todo tasks={tasks} setTasks={setTasks} /> : <Saku />}</>
}

const KEYS = ['rs_profil', 'saku', 'todos', 'xp', 'tasks', 'cards', 'visit', 'nilai', 'rs_theme']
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
      const cek = { rs_profil: v => objek(v) && typeof v.nama === 'string', saku: v => objek(v) && Number.isFinite(v.budget) && Array.isArray(v.items), xp: Number.isFinite, tasks: Array.isArray, cards: Array.isArray, todos: Array.isArray, visit: objek, nilai: objek, rs_theme: v => v === 'dark' || v === 'light' }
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

function Nilai({ onPoint }) {
  const [n, setN] = useSaved('nilai', { tugas: 80, bt: 20, uts: 70, bu: 30, ba: 50, target: 80 })
  const need = (n.target - (n.tugas * n.bt + n.uts * n.bu) / 100) / (n.ba / 100)
  const [end, setEnd] = useState(null), [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => { setNow(Date.now()); if (Date.now() >= end) { clearInterval(t); setEnd(null); onPoint(50); setUsai(true); bunyi(); navigator.vibrate?.([300, 200, 300]) } }, 500)
    return () => clearInterval(t)
  }, [end])
  const alarm = useRef(null), [usai, setUsai] = useState(false)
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
  const mulai = () => { setUsai(false); setNow(Date.now()); if (end) { alarm.current?.close(); alarm.current = null; setEnd(null) } else { siap(); setEnd(Date.now() + 15e5) } }
  const s = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 1500
  const f = (k, label) => <label>{label}<input type="number" value={n[k]} onChange={e => setN({ ...n, [k]: +e.target.value })} /></label>
  return <><section><h2>Target nilai UAS</h2><div className="grid">{f('tugas', 'Nilai tugas')}{f('bt', 'Bobot tugas %')}{f('uts', 'Nilai UTS')}{f('bu', 'Bobot UTS %')}{f('ba', 'Bobot UAS %')}{f('target', 'Target akhir')}</div>
    <h3>{n.bt + n.bu + n.ba !== 100 || n.ba <= 0 ? 'Total bobot harus 100%.' : need > 100 ? 'Target belum terjangkau, butuh ' + need.toFixed(1) : need <= 0 ? 'Target sudah aman.' : 'Kamu butuh minimal ' + need.toFixed(1) + ' di UAS.'}</h3></section>
    <section><h2>Fokus 25 menit</h2><div className="timer">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</div>
      <button onClick={mulai}>{end ? 'Batalkan' : 'Mulai fokus'}</button>
      <button onClick={bunyi}>Tes bunyi</button>
      {usai && <p className="alert" role="status">Sesi fokus selesai. +50 poin, istirahat 5 menit.</p>}</section></>
}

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
  const [docs, setDocs] = useState([]), [docErr, setDocErr] = useState(false)
  const loadDocs = () => db('readonly', s => s.getAll()).then(r => { setDocs(r); setDocErr(false); return r }).catch(err => { setDocErr(true); throw err })
  const point = v => setXp(x => x + v)
  useEffect(() => { loadDocs().catch(() => {}); navigator.storage?.persist?.() }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    const y = new Date(); y.setDate(y.getDate() - 1)
    if (visit.last !== day()) setVisit({ last: day(), streak: visit.last === day(y) ? visit.streak + 1 : 1 })
  }, [])
  const pilihMatkul = n => { setF(n); document.getElementById('gudang')?.scrollIntoView({ behavior: 'smooth' }) }
  const bukaKartu = n => { setKartuF(n); setTab('Kartu'); window.scrollTo({ top: 0 }) }
  const bukaTugas = n => { setJadwalF(n); setTab('Jadwal'); window.scrollTo({ top: 0 }) }
  const adaUmum = docs.some(d => find(d.mk)[0] === 'Umum') || cards.some(c => find(c.mk)[0] === 'Umum') || tasks.some(t => find(t.mk)[0] === 'Umum')
  const daftarMatkul = adaUmum ? [...MATKUL, ['Umum', 'UMM', '#8B98B1']] : MATKUL
  const soon = tasks.filter(t => daysLeft(t.date) >= 0 && daysLeft(t.date) <= 3)
  return <><style>{CSS}</style><Sky />
    <div className="app" inert={warm || perluProfil ? '' : undefined}><aside><h1>Ruang Sipil</h1><button className="akun" aria-label="Edit profil" onClick={() => setUbah(true)}><Avatar p={profil} /><b>{profil?.nama}</b></button><p><b>{Math.floor(xp / 50)} lantai</b><br />{50 - xp % 50} poin lagi</p><p>Streak {visit.streak} hari</p>
      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Tema terang' : 'Tema gelap'}</button>
      <button onClick={() => setWarm(true)}>Daily Warmup</button>
      <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); window.scrollTo({ top: 0 }) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[TABS.indexOf(t)]} /></svg>{t}</button>)}</nav></aside>
      <main>{tab === 'Materi' && <><Hero go={t => t === 'Kartu' ? bukaKartu('Semua') : setTab(t)} profil={profil} /><div className="stats">
          {[['Streak', visit.streak + ' hari', () => setTab('Materi')], ['Kartu hari ini', cards.filter(c => c.due <= day()).length, () => bukaKartu('Semua')], ['Deadline dekat', soon.length, () => bukaTugas('Semua')], ['Total poin', xp, () => setTab('Nilai')]].map(([k, v, go]) =>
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
        {tab === 'Kartu' && <Kartu cards={cards} setCards={setCards} onPoint={point} f={kartuF} setF={setKartuF} />}{tab === 'Lab' && <Lab />}{tab === 'To-Do' && <ToDo tasks={tasks} setTasks={setTasks} />}
        <div hidden={tab !== 'Nilai'}><Nilai onPoint={point} /><Backup /></div></main></div><Intro />{perluProfil && <Profil awal={profil?.nama ? profil : null} onSimpan={p => { setProfil(p); setUbah(false) }} onBatal={profil?.nama ? () => setUbah(false) : null} />}{warm && <Quiz cards={cards} onDone={() => setWarm(false)} onPoint={point} />}</>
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
input,button{font:inherit;padding:11px 18px;margin:4px 6px 4px 0;border:2px solid var(--line);border-radius:14px;max-width:100%}
button{background:var(--lime);border-color:transparent;border-radius:99px;font-weight:700;cursor:pointer;transition:transform .18s cubic-bezier(.3,1.8,.5,1),filter .18s}
button:hover:not(:disabled){transform:translateY(-3px) scale(1.03);filter:brightness(1.05)}button:active:not(:disabled){transform:scale(.94)}
button:focus-visible,input:focus-visible{outline:3px solid var(--coral);outline-offset:2px}input:focus{border-color:var(--blue)}
.search{width:100%;font-size:19px;margin-bottom:18px;padding:16px 22px}
.row{display:block;flex:1;width:100%;text-align:left;border-radius:14px;font-weight:400;overflow-wrap:anywhere}.row b,.row span{display:block}
button.row:hover{transform:translateX(6px)!important}.line{display:flex;align-items:center;flex-wrap:wrap}.link{background:none;color:inherit;text-decoration:underline}
.urgent{border-left:6px solid var(--coral);padding:10px 14px}.alert{background:var(--coral);color:var(--ink);font-weight:700;padding:12px 18px;border-radius:16px;margin-bottom:16px}
.flash{animation:flip .4s both}iframe{width:100%;height:70vh;border:0}svg{width:100%}label{display:block}label input{display:block;width:100%}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.timer{font-size:72px}
.gate{position:fixed;inset:0;z-index:50;display:flex;overflow-y:auto;overscroll-behavior:contain;background:var(--blue);padding:16px}.sheet{background:var(--card);box-shadow:0 14px 40px #2448ff14;border-radius:32px;padding:30px;max-width:520px;width:100%;animation:rise .6s both}
.opt{display:block;width:100%}.opt.right{background:var(--lime);animation:pop .4s}.opt.wrong{background:var(--coral);animation:shake .4s}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}@keyframes draw{from{stroke-dashoffset:1}}@keyframes flip{from{transform:rotateX(-70deg);opacity:0}}
@keyframes pop{50%{transform:scale(1.05)}}@keyframes shake{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
@media(max-width:700px){.app{display:block}aside{position:static;height:auto}main{padding:12px}nav{grid-template-columns:repeat(3,1fr)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

.sheet{color:var(--text)}
input{background:var(--card);color:var(--text);min-height:46px;font-size:16px}button{min-height:44px;color:var(--ink)}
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
section,.hero{padding:18px;border-radius:22px}input:not([type=checkbox]),section>button,.flash button{width:100%;margin-right:0}.hero svg{display:none}iframe{height:60vh}}
select{font:inherit;font-size:16px;min-height:46px;padding:8px 12px;margin:4px 6px 4px 0;border-radius:14px;background:var(--card);color:var(--text);border:2px solid var(--line);max-width:100%}
.badge{display:inline-flex;align-items:center;gap:6px;border:1px solid;border-radius:99px;padding:1px 9px;font:13px 'JetBrains Mono',monospace;color:var(--text)}.badge i{width:8px;height:8px;border-radius:50%}
.filter{display:flex;gap:6px;overflow-x:auto;padding:4px 0 12px}.filter button{white-space:nowrap;flex:none;margin:0}button[aria-pressed=false]{background:var(--soft);color:var(--text)}
.kanvas{display:block;max-width:520px;margin:auto;touch-action:none;font-weight:700}.rumus,.timer,.stats b{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.rumus{background:var(--soft);padding:4px 14px;border-radius:14px;overflow-x:auto}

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
.tembok{display:flex;flex-wrap:wrap-reverse;gap:4px;margin-bottom:14px}
.tembok i{width:46px;height:18px;border:1.5px dashed var(--line);border-radius:4px}.tembok i.isi{border:0;background:linear-gradient(#e8825f,#c85a3a);animation:pasang .5s cubic-bezier(.3,1.8,.5,1)}
@keyframes pasang{from{translate:0 -30px;opacity:0}}@keyframes cap{from{scale:2.5;opacity:0}}
.tempel{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:18px;margin:18px 0 10px}
.catatan{position:relative;display:flex;flex-direction:column;justify-content:space-between;min-height:152px;padding:24px 13px 10px;color:#2b2414;background:var(--note,#ffe970);box-shadow:0 12px 18px #0004,inset 0 1px 0 #ffffffa8;border:1px solid #00000018;border-radius:3px 3px 24px 3px;rotate:var(--rot,-2deg);cursor:grab;transition:rotate .2s,translate .2s,box-shadow .2s,outline-color .2s;animation:tempelkan .42s cubic-bezier(.3,1.8,.5,1)}
.catatan:active{cursor:grabbing}
.catatan:hover{rotate:0deg;translate:0 -4px}
.catatan:before{content:'';position:absolute;top:-9px;left:50%;translate:-50% 0;width:62px;height:19px;background:#ffffff9e;box-shadow:0 1px 4px #0002;rotate:-3deg;pointer-events:none}
.catatan p{margin:0 0 8px;font-weight:700;font-size:14px;line-height:1.35;overflow-wrap:anywhere}.catatan.beres p{text-decoration:line-through;opacity:.55}
.catatan .buang{position:absolute;top:2px;right:2px;background:none;color:#2b2414;box-shadow:none;min-height:30px;padding:4px 8px;margin:0;font-size:13px}
.catatan em{align-self:center;font:800 14px 'JetBrains Mono',monospace;color:#c81e1e;border:3px double;border-radius:6px;padding:2px 8px;rotate:-10deg;margin-bottom:8px;animation:cap .4s}
@keyframes tempelkan{from{scale:1.25;opacity:0}}
.gulir{overflow:hidden;padding:8px 0 14px;mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.gulir>div{display:flex;width:max-content;animation:gulir 28s linear infinite}.gulir>div>div{display:flex;gap:10px;padding-right:10px}
.gulir:hover>div,.gulir:active>div,.gulir:focus-within>div{animation-play-state:paused}
.gulir button{margin:0;white-space:nowrap;border:2px solid var(--c)}.gulir button:nth-child(odd){rotate:-2deg}.gulir button:nth-child(even){rotate:2deg}
@keyframes gulir{to{transform:translateX(-50%)}}
.gate .sheet{margin:auto}summary{cursor:pointer;min-height:44px;font-weight:700}
@media(max-width:700px),(prefers-reduced-motion:reduce){.gulir{overflow-x:auto;mask-image:none}.gulir>div{animation:none}.gulir>div>div[aria-hidden=true]{display:none}}
.angka{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.angka p{margin:8px 0;background:var(--soft);border-radius:14px;padding:10px 12px}
.angka b{display:block;font-size:20px;overflow-wrap:anywhere}.angka b,.rekap b,.nominal{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.minus{color:var(--coral)}
.meter{height:12px;border-radius:99px;background:var(--soft);overflow:hidden}.meter i{display:block;height:100%;max-width:100%;background:var(--grafik)}.meter i.lewat{background:var(--coral)}
.rekap{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin-bottom:12px}.rekap .meter{grid-column:1/-1}.line .row{min-width:140px}.nominal{margin:0 8px}
@media(max-width:700px){form select,form button[type=submit]{width:100%;margin-right:0}}
/* liquid glass */
:root{--kaca:rgba(24,30,54,.48);--kilau:inset 0 1px 0 #ffffff4d,inset 0 -1px 0 #ffffff14,0 18px 50px #00000040;--tepi:#ffffff26;--blur:blur(26px) saturate(190%)}
:root[data-theme=light]{--kaca:rgba(255,255,255,.46);--kilau:inset 0 1px 0 #fff,inset 0 -1px 0 #ffffff80,0 18px 50px #1c3a7a1f;--tepi:#ffffffb3}
body,input,button,select{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Plus Jakarta Sans',system-ui,sans-serif}
h1,h2,h3,.judul h2,.matkul-info b,.stats b{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:-.035em;font-weight:800}
.sky:after{content:'';position:absolute;inset:-25%;background:radial-gradient(circle at 25% 30%,#0a84ff80,transparent 24%),radial-gradient(circle at 75% 40%,#bf5af266,transparent 24%),radial-gradient(circle at 45% 78%,#ff375f59,transparent 22%),radial-gradient(circle at 80% 80%,#64d2ff66,transparent 22%);animation:alir 18s ease-in-out infinite alternate}
@keyframes alir{50%{transform:translate(8%,-6%) rotate(20deg) scale(1.12)}100%{transform:translate(-8%,7%) rotate(-18deg)}}
section,.stats button,.sheet,.judul{background:var(--kaca);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border:1px solid var(--tepi);box-shadow:var(--kilau);border-radius:30px}
.judul{padding:14px 22px}.stats button{border-radius:24px}
input,select,.search{background:var(--kaca);border:1px solid var(--tepi);box-shadow:inset 0 1px 3px #0000001f;border-radius:18px}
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

/* section khusus daftar mata kuliah & materi berjejer ke bawah */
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

/* ---------- To-Do Sticky Notes & Kalender Papan Bulan ---------- */
.proyek{border:1.5px dashed color-mix(in srgb,#f5a623 62%,var(--tepi))}
.proyek-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.proyek-top h2{margin:0 0 4px}.proyek-top p{margin:0;font-size:14px;opacity:.82}
.proyek-form{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:16px}
.proyek-input{flex:1 1 240px;margin:0}
.proyek-tgl{flex:0 1 170px;margin:0}
.proyek-form button[type=submit]{margin:0;white-space:nowrap}
.warna-pilih{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:99px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi)}
.warna-dot{width:24px;height:24px;min-height:24px;padding:0;margin:0;border-radius:50%;background:var(--note);border:2px solid #0002;box-shadow:none}
.warna-dot.on{outline:2.5px solid #0a84ff;outline-offset:2px;transform:scale(1.08)}
.warna-dot:hover:not(:disabled){transform:scale(1.16);filter:none}

.meja-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--tepi)}
.meja-head h3{margin:0;font-size:18px}
.meja-tabs{display:flex;gap:6px;flex-wrap:wrap}
.meja-tabs button{margin:0;min-height:36px;padding:6px 12px;font-size:13px}
.meja-kosong{margin:14px 0 8px;font-size:14px;opacity:.78}
.meja-hint{margin:4px 0 0;opacity:.7}

.catatan.diangkat{rotate:0deg!important;translate:0 -10px;scale:1.05;z-index:4;box-shadow:0 22px 40px #0006,0 0 0 3px #0a84ff}
.catatan-aksi{display:flex;gap:5px;flex-wrap:wrap;margin-top:4px}
.catatan-aksi button{margin:0;flex:1 1 auto;min-height:32px;padding:5px 8px;border-radius:10px;font-size:12px;font-weight:700;background:#ffffffb8;color:#2b2414;box-shadow:0 1px 3px #0002;border:1px solid #00000014}
.catatan-aksi button:hover:not(:disabled){transform:translateY(-1px);background:#fff;filter:none}
.catatan-aksi button.tempel-btn[aria-pressed=true]{background:#0a84ff;color:#fff;border-color:transparent}
.pin-tgl{align-self:flex-start;margin:0 0 6px;padding:3px 8px;min-height:24px;border-radius:8px;background:#00000014;color:#2b2414;box-shadow:none;font:700 11px 'JetBrains Mono',monospace}
.pin-tgl:hover:not(:disabled){background:#00000024;transform:none;filter:none}

.tempel-banner{position:sticky;top:12px;z-index:18;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;padding:12px 16px;border-radius:18px;background:linear-gradient(125deg,#0a84ff,#5e5ce6);color:#fff;border:1px solid #ffffff55;box-shadow:0 14px 32px #0a84ff44;animation:rise .25s both}
.tempel-banner span{font-size:14px;min-width:0;overflow-wrap:anywhere}
.tempel-banner button{margin:0;min-height:36px;padding:6px 14px;background:#fffffff0;color:#0a64d8;box-shadow:none;font-size:13px}

/* Papan Kalender Blueprint */
.kal-sec{scroll-margin-top:68px;background-image:linear-gradient(color-mix(in srgb,var(--text) 4%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--text) 4%,transparent) 1px,transparent 1px);background-size:28px 28px}
.kal-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.kal-bulan small{font:700 11px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.12em;opacity:.7}
.kal-bulan h2{margin:2px 0 0;font-size:clamp(26px,4.5vw,38px);line-height:1}
.kal-bulan h2 span{font-family:'JetBrains Mono',monospace;font-size:.65em;opacity:.65;letter-spacing:0;margin-left:4px}
.kal-nav{display:flex;align-items:center;gap:6px}
.kal-nav button{margin:0;min-height:38px;min-width:38px;padding:6px 12px;border-radius:14px;font-size:18px;line-height:1;background:color-mix(in srgb,var(--soft) 80%,transparent);color:var(--text);border:1px solid var(--tepi);box-shadow:none}
.kal-nav button.kal-today{font-size:13px;padding:6px 14px}

.kal-meta{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--tepi)}
.kal-stats{display:flex;gap:8px;flex-wrap:wrap}
.kal-stat{display:inline-flex;align-items:baseline;gap:5px;padding:5px 11px;border-radius:99px;font-size:12.5px;background:color-mix(in srgb,var(--soft) 78%,transparent);border:1px solid var(--tepi)}
.kal-stat b{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums;font-size:14px}
.kal-filter{display:flex;gap:6px}
.kal-filter button{margin:0;min-height:34px;padding:5px 12px;font-size:12.5px}

.kal-hari,.kal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.kal-hari{margin-bottom:6px}
.kal-hari span{text-align:center;font:700 11px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;opacity:.7;padding:4px 0}
.kal-hari span.akhir{color:#fb923c;opacity:.92}

.kal-cell{position:relative;display:flex;flex-direction:column;justify-content:flex-start;min-width:0;min-height:92px;padding:6px 6px 8px;border-radius:14px;background:color-mix(in srgb,var(--card) 58%,transparent);border:1px solid color-mix(in srgb,var(--text) 11%,transparent);color:var(--text);text-align:left;cursor:pointer;user-select:none;transition:border-color .18s,background .18s,box-shadow .18s,transform .18s}
.kal-cell.akhir{background-image:repeating-linear-gradient(-45deg,transparent,transparent 6px,color-mix(in srgb,var(--text) 4.5%,transparent) 6px,color-mix(in srgb,var(--text) 4.5%,transparent) 12px)}
.kal-cell.luar{opacity:.42}
.kal-cell:hover{border-color:color-mix(in srgb,#38bdf8 60%,transparent);background-color:color-mix(in srgb,#0a84ff 10%,var(--card))}
.kal-cell:focus-visible{outline:3px solid var(--coral);outline-offset:1px}
.kal-cell.hari-ini{border-color:#0a84ff;background-color:color-mix(in srgb,#0a84ff 14%,var(--card))}
.kal-cell.hari-ini .cal-num{background:#0a84ff;color:#fff;padding:1px 6px;border-radius:99px}
.kal-cell.dipilih{border-color:#38bdf8;box-shadow:inset 0 0 0 1.5px #38bdf8,0 8px 20px #0a84ff24}
.kal-cell.target{border:1.5px dashed #f5a623;animation:kedipTarget 1.2s ease-in-out infinite}
.kal-cell.drag-over{background-color:#f5a6232e!important;border:2px dashed #f5a623!important;transform:scale(1.03);z-index:2}
@keyframes kedipTarget{50%{border-color:#38bdf8;background-color:color-mix(in srgb,#0a84ff 16%,var(--card))}}

.kal-cell.baru-tempel:after{content:'';position:absolute;inset:-2px;border-radius:16px;border:2.5px solid #ffe970;pointer-events:none;animation:ringTempel .55s ease-out both}
.kal-cell.baru-tempel.delay:after{animation-delay:.42s}
@keyframes ringTempel{0%{opacity:1;transform:scale(.92)}100%{opacity:0;transform:scale(1.16)}}

.cal-top{display:flex;align-items:center;justify-content:space-between;gap:2px;margin-bottom:4px}
.cal-num{font:700 12px 'JetBrains Mono',monospace;font-variant-numeric:tabular-nums;line-height:1.25}
.cal-more{font:700 10px 'JetBrains Mono',monospace;padding:1px 4px;border-radius:6px;background:color-mix(in srgb,var(--text) 14%,transparent)}
.cal-items{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}

.mini-note{display:block;position:relative;padding:2.5px 5px;border-radius:3px 3px 8px 3px;background:var(--note,#ffe970);color:#2b2414;font-size:10.5px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;rotate:var(--rot,-1.5deg);box-shadow:0 2px 4px #0003;border:1px solid #00000018;cursor:grab}
.mini-note:before{content:'';position:absolute;top:-2px;left:50%;translate:-50% 0;width:16px;height:4px;background:#ffffff9e;pointer-events:none}
.mini-note.selesai{text-decoration:line-through;opacity:.55}
.mini-note.baru{animation:capTempel .36s cubic-bezier(.22,1.6,.4,1) both}
.mini-note.baru-delay{animation:capTempel .36s cubic-bezier(.22,1.6,.4,1) .44s both}
@keyframes capTempel{0%{opacity:0;transform:scale(1.9) rotate(-14deg)}60%{opacity:1;transform:scale(.94) rotate(2deg)}100%{opacity:1;transform:scale(1) rotate(0)}}

.mini-task{display:flex;align-items:center;gap:3px;padding:2px 4px;border-radius:5px;border-left:3px solid var(--c);background:color-mix(in srgb,var(--c) 24%,var(--card));color:var(--text);font-size:10px;line-height:1.2;white-space:nowrap;overflow:hidden}
.mini-task.mendesak{border-left-color:var(--coral);background:color-mix(in srgb,var(--coral) 26%,var(--card))}
.mini-task i{flex:none;font:700 8.5px 'JetBrains Mono',monospace;font-style:normal;opacity:.85}
.mini-task span{overflow:hidden;text-overflow:ellipsis}

.cal-load{height:3px;margin-top:5px;border-radius:99px;background:color-mix(in srgb,var(--text) 10%,transparent);overflow:hidden}
.cal-load i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22c55e,#38bdf8)}
.cal-load i.tugas-bar{background:linear-gradient(90deg,#fb923c,#ff6a4d)}

.kal-legend{display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;font-size:12px;opacity:.8}
.kal-legend span{display:inline-flex;align-items:center;gap:6px}
.kal-legend i{display:inline-block;width:12px;height:10px;border-radius:3px}
.lg-note{background:#ffe970;rotate:-6deg;border:1px solid #0002}
.lg-task{background:#fb923c}
.lg-today{background:#0a84ff;border-radius:99px!important}

/* Detail Tanggal */
.det-card{margin-top:16px;padding:16px;border-radius:22px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi)}
.det-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--tepi)}
.det-head h3{margin:0 0 2px;font-size:19px}
.det-head small{font-size:12.5px;opacity:.76}
.det-badge{padding:4px 10px;border-radius:99px;font:700 11.5px 'JetBrains Mono',monospace;background:color-mix(in srgb,var(--text) 10%,transparent);border:1px solid var(--tepi)}
.det-badge.ini{background:#0a84ff;color:#fff;border-color:transparent}
.det-badge.dekat{background:var(--coral);color:#111a3a;border-color:transparent}
.det-group{margin-top:12px}.det-group h4{margin:0 0 8px;font:700 12px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;opacity:.72}
.det-task-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;margin-bottom:6px;border-radius:12px;background:color-mix(in srgb,var(--c) 12%,var(--card));border:1px solid var(--tepi);border-left:4px solid var(--c)}
.det-task-aksi{display:flex;gap:8px}.det-task-aksi .link{margin:0;padding:4px 8px;min-height:32px;font-size:13px}
.det-notes{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px}
.det-note{min-height:118px;cursor:default}
.det-kosong{margin:12px 0;font-size:13.5px;opacity:.76}
.det-form{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--tepi)}
.det-form input{flex:1 1 200px;margin:0}
.det-form button{margin:0;white-space:nowrap}

/* Daftar Agenda 1 Bulan */
.agenda-bln{margin-top:14px;padding-top:10px;border-top:1px solid var(--tepi)}
.agenda-bln summary{display:flex;align-items:center;font-size:14px}
.agenda-list{display:flex;flex-direction:column;gap:7px;margin-top:8px}
.agenda-row{display:flex;align-items:flex-start;gap:10px;width:100%;margin:0;padding:8px 10px;text-align:left;border-radius:14px;background:color-mix(in srgb,var(--card) 62%,transparent);color:var(--text);border:1px solid var(--tepi);box-shadow:none;min-height:46px}
.agenda-row:hover:not(:disabled){transform:translateX(3px);filter:none;border-color:#38bdf8}
.agenda-row.on{border-color:#38bdf8;background:color-mix(in srgb,#0a84ff 14%,var(--card))}
.agenda-row.hari-ini .agenda-tgl{background:#0a84ff;color:#fff}
.agenda-tgl{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:42px;padding:4px 0;border-radius:10px;background:color-mix(in srgb,var(--soft) 85%,transparent);font-family:'JetBrains Mono',monospace;line-height:1.1}
.agenda-tgl b{font-size:15px}.agenda-tgl small{font-size:9.5px;opacity:.78;text-transform:uppercase}
.agenda-isi{display:flex;flex-wrap:wrap;gap:5px;min-width:0;align-items:center;padding-top:2px}
.agenda-chip{padding:3px 8px;border-radius:8px;font-size:12px;font-weight:700;line-height:1.25;max-width:100%;overflow-wrap:anywhere}
.agenda-chip.note{background:var(--note,#ffe970);color:#2b2414;border:1px solid #00000018}
.agenda-chip.note.selesai{text-decoration:line-through;opacity:.55}
.agenda-chip.task{background:color-mix(in srgb,var(--c) 24%,var(--card));border-left:3px solid var(--c);color:var(--text)}

/* Clone animasi sticky note terbang & menempel ke kalender */
.note-terbang{position:fixed;z-index:90;pointer-events:none;margin:0;padding:14px 12px 10px;border-radius:3px 3px 20px 3px;background:var(--note,#ffe970);color:#2b2414;border:1px solid #0002;overflow:hidden;transform-origin:center center;animation:tempelTerbang .62s cubic-bezier(.2,.9,.28,1.08) forwards}
.note-terbang:before{content:'';position:absolute;top:-7px;left:50%;translate:-50% 0;width:46px;height:14px;background:#ffffffb3;box-shadow:0 1px 3px #0002;rotate:-3deg}
.note-terbang p{margin:0;font-size:12.5px;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
@keyframes tempelTerbang{
  0%{transform:translate(0,0) scale(1) rotate(-4deg);opacity:1;box-shadow:0 12px 20px #0004}
  38%{transform:translate(calc(var(--dx) * .48),calc(var(--dy) * .35 - 52px)) scale(1.12) rotate(10deg);box-shadow:0 34px 55px #0005}
  78%{transform:translate(var(--dx),var(--dy)) scale(var(--s,.46)) rotate(-10deg);opacity:1;box-shadow:0 18px 28px #0004}
  90%{transform:translate(var(--dx),var(--dy)) scale(calc(var(--s,.46) * 1.15)) rotate(-2deg);opacity:1}
  100%{transform:translate(var(--dx),var(--dy)) scale(var(--s,.46)) rotate(-2deg);opacity:0}
}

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
  .proyek-tgl{flex:1 1 100%}
  .kal-hari,.kal-grid{gap:3px}
  .kal-cell{min-height:58px;padding:4px 2px 5px;border-radius:10px}
  .cal-num{font-size:11px}
  .cal-more{font-size:8.5px;padding:0 3px}
  .mini-note{font-size:8.5px;padding:1.5px 3px;rotate:0deg;border-radius:3px}
  .mini-note:before{display:none}
  .mini-task{font-size:8px;padding:1.5px 2px;border-left-width:2px}
  .mini-task span{display:none}
  .det-notes{grid-template-columns:1fr 1fr;gap:10px}
  .det-form button{width:100%}
  .tempel{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
}

/* ---------- Kartu v2: Bulk Import, Mode Kebut, Active Recall ---------- */
textarea{font:inherit;font-size:16px;line-height:1.45;width:100%;min-height:68px;padding:12px 16px;margin:4px 0 8px;border-radius:16px;background:var(--kaca);color:var(--text);border:1px solid var(--tepi);box-shadow:inset 0 1px 3px #0000001f;resize:vertical}
textarea:focus-visible{outline:3px solid var(--coral);outline-offset:2px}textarea:focus{border-color:var(--blue)}
.kartu-top,.kartu-form-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.kartu-form-head h2{margin:0}
.kartu-modes,.kartu-chips{display:flex;gap:6px;flex-wrap:wrap}
.kartu-modes button,.kartu-chips button{margin:0;min-height:36px;padding:6px 12px;font-size:13px;white-space:nowrap}
.kartu-subbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--tepi)}
.kartu-status-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13px;opacity:.82;margin-bottom:10px}
.kartu-prog{flex:1 1 140px;max-width:260px;height:8px}
.kartu-msg{margin:0 0 12px;padding:8px 14px;border-radius:12px;font-size:13px;font-weight:700;background:color-mix(in srgb,#0a84ff 16%,var(--soft));border:1px solid color-mix(in srgb,#38bdf8 45%,transparent)}
.kartu-face{padding:16px;border-radius:22px;background:color-mix(in srgb,var(--soft) 68%,transparent);border:1px solid var(--tepi)}
.kartu-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.tipe-pill{display:inline-flex;align-items:center;padding:2px 9px;border-radius:99px;font:700 11.5px 'JetBrains Mono',monospace;background:color-mix(in srgb,var(--tc) 20%,var(--card));border:1px solid color-mix(in srgb,var(--tc) 60%,transparent);color:var(--text)}
.kartu-box{font:700 11.5px 'JetBrains Mono',monospace;opacity:.72}
.kartu-lapse{padding:2px 8px;border-radius:99px;font:700 11px 'JetBrains Mono',monospace;background:color-mix(in srgb,var(--coral) 24%,var(--card));border:1px solid var(--coral);color:var(--text)}
.kartu-defer{padding:2px 8px;border-radius:99px;font:700 11px 'JetBrains Mono',monospace;background:#f59e0b2e;border:1px solid #f59e0b;color:var(--text)}
.kartu-q{font-size:clamp(20px,3vw,26px);line-height:1.3;margin:6px 0 14px;white-space:pre-wrap;overflow-wrap:anywhere}
.kartu-hint-box{margin:0 0 12px;padding:10px 14px;border-radius:14px;background:#f59e0b1f;border-left:4px solid #f59e0b;font-size:14px;white-space:pre-wrap}
.kartu-ans-box{margin:12px 0;padding:12px 16px;border-radius:16px;background:color-mix(in srgb,#22c55e 12%,var(--card));border:1px solid color-mix(in srgb,#22c55e 40%,transparent)}
.kartu-ans-box small{font:700 11px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;opacity:.7}
.kartu-a{margin:4px 0 0;font-size:17px;font-weight:700;white-space:pre-wrap;overflow-wrap:anywhere}
.kartu-exp{margin:8px 0 0;font-size:13.5px;opacity:.82;white-space:pre-wrap}
.kartu-aksi-bar{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.kartu-aksi-bar button{margin:0}
.ketik-cek{margin:8px 0;padding:10px 14px;border-radius:14px;display:flex;flex-direction:column;gap:2px;font-size:14px}
.ketik-cek.tepat{background:#22c55e24;border-left:4px solid #22c55e}
.ketik-cek.mirip{background:#f59e0b24;border-left:4px solid #f59e0b}
.ketik-cek.beda{background:color-mix(in srgb,var(--coral) 20%,transparent);border-left:4px solid var(--coral)}
.pg-list{display:grid;gap:8px;margin-bottom:8px}
.pg-opt{margin:0;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--tepi);border-radius:14px}
.nilai-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.nilai-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;margin:0;padding:10px 6px;border-radius:16px;color:#fff;border:1px solid #ffffff38;min-height:54px}
.nilai-btn b{font-size:14px;line-height:1.1}.nilai-btn span{font:700 11px 'JetBrains Mono',monospace;opacity:.92}
.nilai-btn.n0{background:linear-gradient(180deg,#ef4444,#b91c1c)}
.nilai-btn.n1{background:linear-gradient(180deg,#f59e0b,#b45309)}
.nilai-btn.n2{background:linear-gradient(180deg,#3b82f6,#1d4ed8)}
.nilai-btn.n3{background:linear-gradient(180deg,#22c55e,#15803d)}
.nilai-btn.saran{outline:3px solid var(--text);outline-offset:2px}
.kbd-hint{margin:10px 0 0;opacity:.62;text-align:center}
.kbd-hint code,.bulk-help code{font-family:'JetBrains Mono',monospace;font-size:.9em;padding:1px 6px;border-radius:6px;background:color-mix(in srgb,var(--text) 10%,transparent)}
.kartu-kosong,.kartu-selesai{padding:14px;border-radius:18px;background:color-mix(in srgb,var(--soft) 68%,transparent);border:1px solid var(--tepi)}
.kartu-kosong p,.kartu-selesai p{margin:0 0 12px}
.kartu-selesai-aksi{display:flex;gap:8px;flex-wrap:wrap}.kartu-selesai-aksi button{margin:0}
.kartu-select-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}.kartu-select-row select{margin:0;flex:1 1 160px}
.simbol-bar{display:flex;gap:5px;overflow-x:auto;padding:4px 0 6px}
.simbol-bar button{flex:none;margin:0;min-width:36px;min-height:34px;padding:4px 8px;border-radius:10px;font:700 14px 'JetBrains Mono',monospace;background:var(--soft);color:var(--text);border:1px solid var(--tepi);box-shadow:none}
.bulk-help{margin:0 0 10px;font-size:13.5px;opacity:.84}
.bulk-check{display:inline-flex;align-items:center;gap:8px;font-size:13.5px;margin:2px 0 8px;cursor:pointer}
.bulk-check input{width:auto;min-height:0;margin:0}
.bulk-stat{margin:0 0 8px;font-size:13px;opacity:.88}
.kartu-cari{width:100%;margin:8px 0 12px}
.kartu-list{display:flex;flex-direction:column;gap:8px}
.kartu-list-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:16px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi)}
.kartu-list-row .row{padding:6px 8px;background:transparent;box-shadow:none;border:0}
.kartu-prev{white-space:pre-wrap;overflow-wrap:anywhere}
.kartu-list-aksi{display:flex;flex-direction:column;gap:2px;flex:none}
.kartu-list-aksi .link{margin:0;padding:4px 8px;min-height:34px;font-size:13px}
@media(max-width:700px){
  .nilai-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .kbd-hint{display:none}
  .kartu-aksi-bar button{flex:1 1 auto}
  .kartu-list-row{flex-direction:column;align-items:stretch}
  .kartu-list-aksi{flex-direction:row;justify-content:flex-end}
}
`  return <div className={'matkul-kanan' + (compact ? ' ringkas' : '')}>
    <button type="button" className={'mk-box kartu' + (jmlKartu === 0 ? ' kosong' : '')} aria-label={`Lihat ${jmlKartu} kartu jatuh tempo ${mk}`} onClick={() => onKartu(mk)}>
      <b>{jmlKartu}</b><span>Kartu</span>
    </button>
    <button type="button" className={'mk-box tugas' + (jmlTugas === 0 ? ' kosong' : '')} aria-label={`Lihat ${jmlTugas} tugas ${mk}`} onClick={() => onTugas(mk)}>
      <b>{jmlTugas}</b><span>Tugas</span>
    </button>
  </div>
}

const BANK = [
  ['Manakah yang merupakan besaran skalar?', ['Usaha', 'Gaya', 'Perpindahan'], 'Usaha dan energi adalah skalar, gaya adalah vektor.'],
  ['Resultan 6 N dan 8 N yang tegak lurus?', ['10 N', '14 N', '2 N'], '√(6² + 8²) = 10 N, bukan dijumlah biasa.'],
  ['Dua gaya 10 N mengapit 60°. Resultannya?', ['10√3 N', '20 N', '10 N'], '√(100 + 100 + 200·cos 60°) = √300.'],
  ['(4i + 2j) + (3i + 6j) = ?', ['7i + 8j', '12i + 12j', '15'], 'Jumlahkan komponen sejenis.'],
  ['Hasil k × i adalah?', ['j', '−j', 'k'], 'Ikuti siklus i → j → k → i.'],
  ['Dimensi daya?', ['[M][L]²[T]⁻³', '[M][L]²[T]⁻²', '[M][L][T]⁻¹'], 'Daya = energi per waktu.'],
  ['Momen maksimum balok sederhana dengan beban merata q?', ['qL²/8', 'qL²/2', 'qL/4'], 'Di tengah bentang, M = qL²/8.'],
  ['Momen maksimum balok sederhana dengan beban P di tengah?', ['PL/4', 'PL/8', 'PL/2'], 'Reaksi P/2 dikali lengan L/2.'],
  ['Kuat tekan beton f’c umumnya diacu pada umur?', ['28 hari', '7 hari', '90 hari'], 'Umur standar pengujian adalah 28 hari.'],
  ['Uji slump digunakan untuk mengukur?', ['Kelecakan beton segar', 'Kuat tarik', 'Kadar udara'], 'Slump menunjukkan workability.'],
  ['Jumlah reaksi pada tumpuan jepit (2D)?', ['3', '1', '2'], 'Gaya horizontal, vertikal, dan momen.'],
  ['Modulus elastisitas baja tulangan menurut SNI?', ['200.000 MPa', '20.000 MPa', '2.000 MPa'], 'Es = 200.000 MPa.'],
  ['Kadar air tanah didefinisikan sebagai?', ['Berat air / berat butiran kering', 'Berat air / berat total', 'Volume air / volume pori'], 'w = Ww/Ws × 100%.'],
  ['Tekanan hidrostatis pada kedalaman h?', ['ρgh', 'ρg/h', 'ρh²'], 'Tekanan naik linear terhadap kedalaman.'],
  ['Persamaan debit aliran?', ['Q = A·v', 'Q = A/v', 'Q = v/A'], 'Luas penampang dikali kecepatan.'],
].map(([q, o, e]) => ({ q, o, a: o[0], e }))
const shuffle = a => [...a].sort(() => Math.random() - 0.5)

function Quiz({ cards, onDone, onPoint }) {
  const [list] = useState(() => shuffle([...BANK, ...cards.map(c => ({ q: c.q, a: c.a, e: c.a, open: true }))]).slice(0, 3)
    .map(x => ({ ...x, o: x.open ? [] : shuffle(x.o) })))
  const [i, setI] = useState(0), [pick, setPick] = useState(null)
  const x = list[i]
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onDone() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onDone])
  const answer = v => { setPick(v); if (v === x.a) onPoint(10) }
  const next = () => { setPick(null); i + 1 < list.length ? setI(i + 1) : onDone() }
  return <div className="gate" role="dialog" aria-modal="true" aria-label="Daily Warmup"><div className="sheet">
    <h1>Daily Warmup</h1><p>Soal {i + 1} dari {list.length}</p><h2>{x.q}</h2>
    {x.open
      ? pick === null ? <button onClick={() => setPick('open')}>Lihat jawaban</button> : null
      : x.o.map(o => <button key={o} disabled={pick !== null} onClick={() => answer(o)}
          className={'opt ' + (pick && o === x.a ? 'right' : pick === o ? 'wrong' : '')}>{o}</button>)}
    {pick !== null && <><p>{x.e}</p>{x.open
      ? <><button onClick={next}>Belum ingat +0</button><button onClick={() => { onPoint(10); next() }}>Ingat +10</button></>
      : <button onClick={next}>{i + 1 < list.length ? 'Soal berikutnya' : 'Selesai'}</button>}</>}
    <button className="link" onClick={onDone}>Tutup</button>
  </div></div>
}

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
      await db('readwrite', s => s.put({ id: crypto.randomUUID(), name: file.name, mk, topik: topik.trim() || 'Lainnya', pages, file }))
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

function Kartu({ cards, setCards, onPoint, f, setF }) {
  const [q, setQ] = useState(''), [a, setA] = useState(''), [hint, setHint] = useState(''), [mk, setMk] = useState(f === 'Semua' ? 'Fisika' : f)
  const [show, setShow] = useState(0)
  const [edit, setEdit] = useState(null), form = useRef(null)
  useEffect(() => { setShow(0) }, [f])
  const kosong = () => { setQ(''); setA(''); setHint(''); setEdit(null) }
  const simpan = () => {
    const isi = { q: q.trim(), a: a.trim(), hint: hint.trim(), mk }
    if (!isi.q || !isi.a) return
    setCards(edit ? cards.map(x => x.id === edit ? { ...x, ...isi } : x) : [...cards, { id: Date.now(), ...isi, box: 0, due: day() }])
    kosong()
  }
  const due = cards.filter(c => c.due <= day() && cocok(f, c.mk)), c = due[0]
  const grade = (g, xp) => {
    const box = [0, Math.max(1, c.box), Math.min(c.box + 1, 5), Math.min(c.box + 2, 5)][g], d = new Date()
    d.setDate(d.getDate() + (g === 0 ? 0 : g === 1 ? 1 : [0, 1, 3, 7, 14, 30][box]))
    setCards([...cards.filter(x => x.id !== c.id), { ...c, box, due: day(d) }]); setShow(0); onPoint(xp)
  }
  return <><Chips value={f} onChange={v => { setF(v); setShow(0) }} /><section><h2>Ulangan hari ini: {due.length} kartu</h2>
    {c ? <div className="flash" key={c.id}><Badge mk={c.mk} /><h3>{c.q}</h3>
      {show === 1 && <p>Hint: {c.hint || 'Belum ada hint untuk kartu ini.'}</p>}
      {show === 2 ? <><p>{c.a}</p>{[['Ulang', 0], ['Ragu', 2], ['Paham', 5], ['Hafal', 10]].map(([t, xp], g) => <button key={t} onClick={() => grade(g, xp)}>{t} +{xp}</button>)}</>
        : <><button onClick={() => setShow(1)}>Lihat hint</button><button onClick={() => setShow(2)}>Lihat jawaban</button></>}</div>
      : <p>Tidak ada kartu yang jatuh tempo.</p>}</section>
    <section ref={form}><h2>Buat kartu</h2><Pilih value={mk} onChange={setMk} />
      <input placeholder="Pertanyaan" value={q} onChange={e => setQ(e.target.value)} />
      <input placeholder="Hint / analogi (opsional)" value={hint} onChange={e => setHint(e.target.value)} />
      <input placeholder="Jawaban" value={a} onChange={e => setA(e.target.value)} />
      <button onClick={simpan}>{edit ? 'Simpan perubahan' : 'Simpan kartu'}</button>{edit && <button onClick={kosong}>Batal</button>}</section>
    <section><details><summary>Kelola kartu tersimpan ({cards.length})</summary>
      {cards.map(x => <div className="line" key={x.id}><div className="row"><b><Badge mk={x.mk} /> {x.q}</b><span>{x.a}</span></div>
        <button className="link" onClick={() => { setEdit(x.id); setQ(x.q); setA(x.a); setHint(x.hint || ''); setMk(x.mk || 'Umum'); form.current?.scrollIntoView({ behavior: 'smooth' }) }}>Edit</button>
        <button className="link" onClick={() => { if (confirm('Hapus kartu ini?')) { setCards(cards.filter(y => y.id !== x.id)); if (edit === x.id) kosong() } }}>Hapus</button></div>)}
    </details></section></>
}

function Balok() {
  const [L, setL] = useState(6), [P, setP] = useState(20), [a, setAa] = useState(3), [w, setW] = useState(5)
  const ubahL = v => { setL(v); setAa(old => Math.min(old, v)) }
  const Ra = P * (L - a) / L + w * L / 2, Rb = P + w * L - Ra
  const xs = [...Array.from({ length: 101 }, (_, i) => i * L / 100), ...(a > 0 && a < L ? [a, a + 1e-6] : [])].sort((m, n) => m - n)
  const V = x => Ra - w * x - (x > a || a === 0 ? P : 0), M = x => Ra * x - w * x * x / 2 - (x > a ? P * (x - a) : 0)
  const plot = (f, down, title) => {
    const vals = xs.map(f), hi = Math.max(...vals), lo = Math.min(...vals), max = Math.max(Math.abs(hi), Math.abs(lo)) || 1
    const tanda = v => (v > 0.005 ? '+' : v < -0.005 ? '−' : '') + Math.abs(v).toFixed(2)
    const pts = xs.map(x => `${x / L * 600},${80 + (down ? 1 : -1) * f(x) / max * 70}`).join(' ')
    return <><h3>{title}: maks {tanda(hi)}, min {tanda(lo)}</h3><svg viewBox="0 0 600 160"><line x1="0" y1="80" x2="600" y2="80" stroke="currentColor" />
      <polygon points={`0,80 ${pts} 600,80`} fill="#f5b80066" stroke="var(--grafik)" strokeWidth="2.5" /></svg></>
  }
  const slider = (label, v, set, min, max) => <label>{label}: <b>{v}</b><input type="range" min={min} max={max} step="0.5" value={v} onChange={e => set(+e.target.value)} /></label>
  return <section><h2>Lab balok sederhana</h2><p>Tebak dulu bentuk diagramnya, lalu geser beban untuk membuktikan.</p>
    {slider('Bentang L (m)', L, ubahL, 2, 12)}{slider('Beban terpusat P (kN)', P, setP, 0, 100)}
    {slider('Posisi P dari kiri (m)', a, setAa, 0, L)}{slider('Beban merata q (kN/m)', w, setW, 0, 30)}
    <p>Reaksi kiri <b>{Ra.toFixed(2)} kN</b>, reaksi kanan <b>{Rb.toFixed(2)} kN</b></p>
    {plot(V, false, 'Gaya lintang SFD (kN)')}{plot(M, true, 'Momen BMD (kNm)')}</section>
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
  const [sub, setSub] = useState('Vektor')
  return <><div className="filter">{['Vektor', 'Balok'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>Lab {t.toLowerCase()}</button>)}</div>{sub === 'Vektor' ? <Vektor /> : <Balok />}</>
}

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

/* ---------- To-Do Sticky Notes & Kalender Papan Bulan ---------- */
const NOTE_WARNA = [['Kuning', '#ffe970'], ['Pink', '#ffb3c7'], ['Biru', '#a8e6ff'], ['Hijau', '#c8f59a']]
const HARI_PEND = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const fmtTgl = s => parseYmd(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtPendek = s => parseYmd(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const warnaIdx = (t, i = 0) => Number.isInteger(t?.color) && t.color >= 0 && t.color < NOTE_WARNA.length ? t.color : Math.abs(i) % NOTE_WARNA.length
const labelHari = n => n < 0 ? 'Sudah lewat' : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : n + ' hari lagi'
const rotNote = id => ((Number(id) || 0) % 5 - 2) * 1.15

function Todo({ tasks, setTasks }) {
  const [list, setList] = useSaved('todos', [])
  const [text, setText] = useState(''), [date, setDate] = useState(''), [color, setColor] = useState(0)
  const [trayMode, setTrayMode] = useState('belum')
  const [bulanKal, setBulanKal] = useState(() => day().slice(0, 7))
  const [selected, setSelected] = useState(() => day())
  const [filterKal, setFilterKal] = useState('semua')
  const [quickText, setQuickText] = useState('')
  const [heldId, setHeldId] = useState(null)
  const [dragId, setDragId] = useState(null), [overDate, setOverDate] = useState('')
  const [terbang, setTerbang] = useState(null)
  const [baruTempel, setBaruTempel] = useState(null)
  const [flightTick, setFlightTick] = useState(0)

  const noteRefs = useRef({})
  const addBtnRef = useRef(null)
  const quickBtnRef = useRef(null)
  const kalRef = useRef(null)
  const pendingRef = useRef(null)
  const timersRef = useRef([])

  const jadwalkan = (fn, ms) => {
    const id = setTimeout(() => { timersRef.current = timersRef.current.filter(x => x !== id); fn() }, ms)
    timersRef.current.push(id)
  }
  useEffect(() => () => { timersRef.current.forEach(clearTimeout); timersRef.current = [] }, [])

  useEffect(() => {
    if (heldId === null) return
    const esc = e => { if (e.key === 'Escape') setHeldId(null) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [heldId])

  useEffect(() => {
    const p = pendingRef.current
    if (!p) return
    const raf = requestAnimationFrame(() => {
      const cell = kalRef.current?.querySelector(`[data-date="${p.targetDate}"]`)
      pendingRef.current = null
      if (!cell) return
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const toRect = cell.getBoundingClientRect()
      const offScreen = toRect.bottom < 0 || toRect.top > window.innerHeight
      if (reduce || p.direct || offScreen || !p.fromRect) {
        if (offScreen) cell.scrollIntoView({ behavior: 'smooth', block: 'center' })
        setBaruTempel({ date: p.targetDate, id: p.id, delay: false })
        jadwalkan(() => setBaruTempel(old => old?.id === p.id ? null : old), 760)
        return
      }
      const cw = 156, ch = 88
      const startL = p.fromRect.left + p.fromRect.width / 2 - cw / 2
      const startT = p.fromRect.top + p.fromRect.height / 2 - ch / 2
      const dx = (toRect.left + toRect.width / 2) - (startL + cw / 2)
      const dy = (toRect.top + toRect.height / 2) - (startT + ch / 2)
      const s = Math.max(0.26, Math.min(0.62, toRect.width / cw))
      setBaruTempel({ date: p.targetDate, id: p.id, delay: true })
      setTerbang({ key: p.id + '-' + Date.now(), text: p.text, warna: NOTE_WARNA[p.color][1], startL, startT, cw, ch, dx, dy, s })
      jadwalkan(() => setTerbang(null), 650)
      jadwalkan(() => setBaruTempel(old => old?.id === p.id ? null : old), 980)
    })
    return () => cancelAnimationFrame(raf)
  }, [bulanKal, flightTick])

  const luncurkan = (note, fromRect, targetDate, direct = false) => {
    const targetYM = targetDate.slice(0, 7)
    pendingRef.current = { id: note.id, text: note.text, color: warnaIdx(note, note.id), fromRect, targetDate, direct }
    setSelected(targetDate)
    if (bulanKal !== targetYM) setBulanKal(targetYM)
    setFlightTick(x => x + 1)
  }

  const add = e => {
    e?.preventDefault()
    const isi = text.trim()
    if (!isi) return
    const item = { id: Date.now(), text: isi, done: false, color, ...(date ? { date } : {}) }
    const rect = addBtnRef.current?.getBoundingClientRect()
    setList(old => [...old, item])
    setText('')
    setColor(c => (c + 1) % NOTE_WARNA.length)
    if (date) {
      luncurkan(item, rect, date)
      setDate('')
    }
  }

  const addDiTanggal = e => {
    e.preventDefault()
    const isi = quickText.trim()
    if (!isi) return
    const c = list.length % NOTE_WARNA.length
    const item = { id: Date.now(), text: isi, done: false, color: c, date: selected }
    const rect = quickBtnRef.current?.getBoundingClientRect()
    setList(old => [...old, item])
    setQuickText('')
    luncurkan(item, rect, selected)
  }

  const tempelKe = (id, targetDate, direct = false) => {
    const note = list.find(x => x.id === id)
    if (!note) return
    const rect = noteRefs.current[id]?.getBoundingClientRect() || null
    const updated = { ...note, date: targetDate }
    setList(old => old.map(x => x.id === id ? updated : x))
    setHeldId(null); setDragId(null); setOverDate('')
    luncurkan(updated, rect, targetDate, direct)
  }

  const lepasTanggal = id => setList(old => old.map(x => x.id === id ? { ...x, date: '' } : x))
  const toggleDone = id => setList(old => old.map(x => x.id === id ? { ...x, done: !x.done } : x))
  const hapusNote = id => { setList(old => old.filter(x => x.id !== id)); if (heldId === id) setHeldId(null) }
  const mulaiTempel = id => {
    if (heldId === id) { setHeldId(null); return }
    setHeldId(id)
    setTimeout(() => kalRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
  }
  const lompatKe = ds => { setSelected(ds); setBulanKal(ds.slice(0, 7)); kalRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }

  const done = list.filter(t => t.done)
  const unpinned = list.filter(t => !t.date)
  const trayList = trayMode === 'belum' ? unpinned : list
  const heldNote = list.find(x => x.id === heldId) || null

  // Hitung grid kalender bulan aktif (Senin - Minggu)
  const [ky, km] = bulanKal.split('-').map(Number)
  const firstDow = (new Date(ky, km - 1, 1).getDay() + 6) % 7
  const daysInMonth = new Date(ky, km, 0).getDate()
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7
  const selKal = Array.from({ length: totalCells }, (_, idx) => {
    const d = new Date(ky, km - 1, 1 - firstDow + idx)
    return { ds: ymd(d.getFullYear(), d.getMonth(), d.getDate()), num: d.getDate(), luar: d.getMonth() !== km - 1, akhir: idx % 7 >= 5 }
  })
  const geserBulan = delta => {
    const d = new Date(ky, km - 1 + delta, 1)
    setBulanKal(ymd(d.getFullYear(), d.getMonth(), 1).slice(0, 7))
  }
  const hariIni = day()

  const notesByDate = {}
  list.forEach((t, i) => {
    if (!t.date) return
    ;(notesByDate[t.date] ||= []).push({ ...t, _c: warnaIdx(t, i) })
  })
  const tasksByDate = {}
  tasks.forEach(t => {
    if (!t.date) return
    ;(tasksByDate[t.date] ||= []).push(t)
  })

  const noteBulan = list.filter(t => t.date?.startsWith(bulanKal))
  const taskBulan = tasks.filter(t => t.date?.startsWith(bulanKal))
  const noteBulanDone = noteBulan.filter(t => t.done).length
  const showNote = filterKal !== 'tugas', showTask = filterKal !== 'note'

  const tglAktif = [...new Set([
    ...(showNote ? noteBulan.map(t => t.date) : []),
    ...(showTask ? taskBulan.map(t => t.date) : []),
  ])].sort()

  const selNotes = notesByDate[selected] || []
  const selTasks = tasksByDate[selected] || []
  const selSisa = daysLeft(selected)

  const handleCellClick = ds => {
    if (heldId !== null) tempelKe(heldId, ds)
    else setSelected(ds)
  }

  return <>
    <section className="proyek">
      <div className="proyek-top">
        <div>
          <h2>Proyek hari ini</h2>
          <p>{list.length === 0 ? 'Tulis sticky note pertamamu, lalu tempel ke kalender.' : done.length === list.length ? 'Tembok selesai, mantap!' : `${done.length} dari ${list.length} bata terpasang · ${list.filter(t => t.date).length} ditempel di kalender`}</p>
        </div>
        {done.length > 0 && <button type="button" className="matkul-reset" onClick={() => { setList(list.filter(t => !t.done)); if (heldNote?.done) setHeldId(null) }}>Bersihkan selesai ({done.length})</button>}
      </div>
      <div className="tembok" aria-hidden="true">{list.map((t, i) => <i key={t.id} className={i < done.length ? 'isi' : ''} />)}</div>

      <form className="proyek-form" onSubmit={add}>
        <input className="proyek-input" placeholder="Tulis catatan, misal: kerjakan 5 soal reaksi tumpuan" value={text} onChange={e => setText(e.target.value)} />
        <input type="date" className="proyek-tgl" aria-label="Langsung tempel ke tanggal (opsional)" value={date} onChange={e => setDate(e.target.value)} />
        <div className="warna-pilih" role="group" aria-label="Pilih warna sticky note">
          {NOTE_WARNA.map(([nama, hex], idx) => <button type="button" key={nama} className={'warna-dot' + (color === idx ? ' on' : '')} style={{ '--note': hex }} aria-label={'Warna ' + nama} aria-pressed={color === idx} onClick={() => setColor(idx)} />)}
        </div>
        <button ref={addBtnRef} type="submit">{date ? 'Tambah & Tempel' : 'Tambah note'}</button>
      </form>

      <div className="meja-head">
        <h3>Meja catatan</h3>
        <div className="meja-tabs">
          <button type="button" aria-pressed={trayMode === 'belum'} onClick={() => setTrayMode('belum')}>Belum ditempel ({unpinned.length})</button>
          <button type="button" aria-pressed={trayMode === 'semua'} onClick={() => setTrayMode('semua')}>Semua ({list.length})</button>
        </div>
      </div>

      {trayList.length === 0
        ? <p className="meja-kosong">{trayMode === 'belum' && list.length > 0 ? 'Semua sticky note sudah tertempel rapi di kalender.' : 'Belum ada sticky note di meja. Tambah catatan di atas!'}</p>
        : <div className="tempel">{trayList.map((t, i) => {
            const cIdx = warnaIdx(t, i)
            const diangkat = heldId === t.id
            return <article
              key={t.id}
              ref={el => { if (el) noteRefs.current[t.id] = el; else delete noteRefs.current[t.id] }}
              className={'catatan' + (t.done ? ' beres' : '') + (diangkat ? ' diangkat' : '')}
              style={{ '--note': NOTE_WARNA[cIdx][1], '--rot': rotNote(t.id) + 'deg' }}
              draggable
              onDragStart={e => { setDragId(t.id); setHeldId(null); e.dataTransfer.setData('text/plain', String(t.id)); e.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => { setDragId(null); setOverDate('') }}
            >
              <button type="button" className="buang" aria-label={'Hapus: ' + t.text} onClick={() => hapusNote(t.id)}>✕</button>
              <p>{t.text}</p>
              {t.done && <em>SELESAI</em>}
              {t.date && <button type="button" className="pin-tgl" onClick={() => lompatKe(t.date)}>📌 {fmtPendek(t.date)}</button>}
              <div className="catatan-aksi">
                <button type="button" className="tempel-btn" aria-pressed={diangkat} onClick={() => mulaiTempel(t.id)}>{diangkat ? 'Batal' : t.date ? 'Pindah' : '📌 Tempel'}</button>
                <button type="button" className="cek" aria-pressed={t.done} onClick={() => toggleDone(t.id)}>{t.done ? '✓ Beres' : 'Selesai'}</button>
              </div>
            </article>
          })}</div>}
      <p className="meja-hint"><small>Tips: klik <b>📌 Tempel</b> lalu tap tanggal di kalender (atau seret langsung di laptop) untuk menempelkan sticky note.</small></p>
    </section>

    {heldNote && <div className="tempel-banner" role="status">
      <span>📌 Pilih tanggal di kalender untuk menempel: <b>{heldNote.text}</b></span>
      <button type="button" onClick={() => setHeldId(null)}>Batal</button>
    </div>}

    <section className="kal-sec" ref={kalRef}>
      <div className="kal-head">
        <div className="kal-bulan">
          <small>Papan Bulan</small>
          <h2>{BULAN_ID[km - 1]} <span>{ky}</span></h2>
        </div>
        <div className="kal-nav">
          <button type="button" aria-label="Bulan sebelumnya" onClick={() => geserBulan(-1)}>‹</button>
          <button type="button" className="kal-today" onClick={() => { setBulanKal(hariIni.slice(0, 7)); setSelected(hariIni) }}>Hari ini</button>
          <button type="button" aria-label="Bulan berikutnya" onClick={() => geserBulan(1)}>›</button>
        </div>
      </div>

      <div className="kal-meta">
        <div className="kal-stats">
          <span className="kal-stat"><b>{noteBulan.length}</b> sticky note</span>
          <span className="kal-stat"><b>{taskBulan.length}</b> tugas/ujian</span>
          <span className="kal-stat"><b>{noteBulanDone}</b> beres</span>
        </div>
        <div className="kal-filter" role="group" aria-label="Filter isi kalender">
          {[['semua', 'Semua'], ['note', 'Note'], ['tugas', 'Tugas']].map(([v, label]) =>
            <button type="button" key={v} aria-pressed={filterKal === v} onClick={() => setFilterKal(v)}>{label}</button>)}
        </div>
      </div>

      <div className="kal-hari" aria-hidden="true">{HARI_PEND.map((h, i) => <span key={h} className={i >= 5 ? 'akhir' : ''}>{h}</span>)}</div>
      <div className="kal-grid">
        {selKal.map(({ ds, num, luar, akhir }) => {
          const nList = showNote ? (notesByDate[ds] || []) : []
          const tList = showTask ? (tasksByDate[ds] || []) : []
          const total = nList.length + tList.length
          const isBaru = baruTempel?.date === ds
          const gabungan = [
            ...tList.map(t => ({ kind: 'task', item: t })),
            ...nList.map(n => ({ kind: 'note', item: n })),
          ]
          const maxShow = 2
          const sisa = gabungan.length - maxShow
          const doneCount = nList.filter(x => x.done).length
          const pct = total > 0 ? (nList.length > 0 ? doneCount / nList.length * 100 : 0) : 0
          return <div
            key={ds}
            role="button"
            tabIndex={0}
            data-date={ds}
            aria-label={`${fmtTgl(ds)}, ${nList.length} sticky note, ${tList.length} tugas`}
            aria-pressed={selected === ds}
            className={'kal-cell'
              + (luar ? ' luar' : '')
              + (akhir ? ' akhir' : '')
              + (ds === hariIni ? ' hari-ini' : '')
              + (selected === ds ? ' dipilih' : '')
              + (heldId !== null ? ' target' : '')
              + (overDate === ds ? ' drag-over' : '')
              + (isBaru ? ' baru-tempel' + (baruTempel.delay ? ' delay' : '') : '')}
            onClick={() => handleCellClick(ds)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCellClick(ds) } }}
            onDragOver={e => { e.preventDefault(); if (overDate !== ds) setOverDate(ds) }}
            onDragLeave={() => { if (overDate === ds) setOverDate('') }}
            onDrop={e => {
              e.preventDefault()
              const raw = Number(e.dataTransfer.getData('text/plain')) || dragId
              if (raw) tempelKe(raw, ds, true)
            }}
          >
            <div className="cal-top">
              <span className="cal-num">{num}</span>
              {sisa > 0 && <span className="cal-more">+{sisa}</span>}
            </div>
            <div className="cal-items">
              {gabungan.slice(0, maxShow).map(g => g.kind === 'task'
                ? <span key={'t' + g.item.id} className={'mini-task' + (daysLeft(g.item.date) <= 3 && daysLeft(g.item.date) >= 0 ? ' mendesak' : '')} style={{ '--c': find(g.item.mk)[2] }} title={`${find(g.item.mk)[1]}: ${g.item.name}`}>
                    <i>{find(g.item.mk)[1]}</i> <span>{g.item.name}</span>
                  </span>
                : <span
                    key={'n' + g.item.id}
                    draggable
                    onDragStart={e => { e.stopPropagation(); setDragId(g.item.id); setHeldId(null); e.dataTransfer.setData('text/plain', String(g.item.id)); e.dataTransfer.effectAllowed = 'move' }}
                    onDragEnd={e => { e.stopPropagation(); setDragId(null); setOverDate('') }}
                    className={'mini-note' + (g.item.done ? ' selesai' : '') + (isBaru && baruTempel?.id === g.item.id ? (baruTempel.delay ? ' baru-delay' : ' baru') : '')}
                    style={{ '--note': NOTE_WARNA[g.item._c][1], '--rot': rotNote(g.item.id) + 'deg' }}
                    title={g.item.text}
                  >{g.item.text}</span>
              )}
            </div>
            {total > 0 && <div className="cal-load" aria-hidden="true">
              <i className={tList.length > 0 && nList.length === 0 ? 'tugas-bar' : ''} style={{ width: (tList.length > 0 && doneCount === 0 ? Math.min(100, total * 35) : Math.max(25, pct)) + '%' }} />
            </div>}
          </div>
        })}
      </div>

      <div className="kal-legend" aria-hidden="true">
        <span><i className="lg-note" /> Sticky note To-Do</span>
        <span><i className="lg-task" /> Tugas/Ujian (dari Jadwal)</span>
        <span><i className="lg-today" /> Hari ini</span>
      </div>

      {/* Panel Detail Tanggal Terpilih */}
      <div className="det-card">
        <div className="det-head">
          <div>
            <h3>{fmtTgl(selected)}</h3>
            <small>{selNotes.length} sticky note · {selTasks.length} tugas/ujian</small>
          </div>
          <span className={'det-badge' + (selSisa === 0 ? ' ini' : selSisa > 0 && selSisa <= 3 ? ' dekat' : '')}>{labelHari(selSisa)}</span>
        </div>

        {selTasks.length > 0 && <div className="det-group">
          <h4>Tugas &amp; Ujian</h4>
          {selTasks.map(t => <div className="det-task-row" style={{ '--c': find(t.mk)[2] }} key={t.id}>
            <div><b><Badge mk={t.mk} /> {t.name}</b></div>
            <div className="det-task-aksi">
              <button type="button" className="link" onClick={() => ics(t)}>Ke kalender</button>
              <button type="button" className="link" onClick={() => setTasks(tasks.filter(x => x.id !== t.id))}>Selesai</button>
            </div>
          </div>)}
        </div>}

        {selNotes.length > 0 && <div className="det-group">
          <h4>Sticky Note Tertempel</h4>
          <div className="det-notes">{selNotes.map((t, i) => <article
            key={t.id}
            ref={el => { if (el) noteRefs.current[t.id] = el; else delete noteRefs.current[t.id] }}
            className={'catatan det-note' + (t.done ? ' beres' : '') + (heldId === t.id ? ' diangkat' : '')}
            style={{ '--note': NOTE_WARNA[warnaIdx(t, i)][1], '--rot': rotNote(t.id) * 0.7 + 'deg' }}
          >
            <button type="button" className="buang" aria-label={'Hapus: ' + t.text} onClick={() => hapusNote(t.id)}>✕</button>
            <p>{t.text}</p>
            {t.done && <em>SELESAI</em>}
            <div className="catatan-aksi">
              <button type="button" className="cek" aria-pressed={t.done} onClick={() => toggleDone(t.id)}>{t.done ? '✓ Beres' : 'Selesai'}</button>
              <button type="button" className="tempel-btn" aria-pressed={heldId === t.id} onClick={() => mulaiTempel(t.id)}>{heldId === t.id ? 'Batal' : 'Pindah'}</button>
              <button type="button" className="lepas-btn" onClick={() => lepasTanggal(t.id)}>Lepas</button>
            </div>
          </article>)}</div>
        </div>}

        {!selNotes.length && !selTasks.length && <p className="det-kosong">Tanggal ini masih kosong — tempel sticky note baru di bawah atau pilih note dari meja di atas.</p>}

        <form className="det-form" onSubmit={addDiTanggal}>
          <input placeholder={`Tempel sticky note baru di ${fmtPendek(selected)}…`} value={quickText} onChange={e => setQuickText(e.target.value)} />
          <button ref={quickBtnRef} type="submit">📌 Tempel</button>
        </form>
      </div>

      {/* Ringkasan Seluruh Agenda 1 Bulan (praktis di HP!) */}
      <details className="agenda-bln">
        <summary>Daftar seluruh agenda {BULAN_ID[km - 1]} ({tglAktif.length} hari aktif)</summary>
        {tglAktif.length === 0
          ? <p className="det-kosong">Belum ada sticky note atau tugas di {BULAN_ID[km - 1]} {ky}.</p>
          : <div className="agenda-list">{tglAktif.map(ds => {
              const ns = showNote ? (notesByDate[ds] || []) : []
              const ts = showTask ? (tasksByDate[ds] || []) : []
              return <button type="button" key={ds} className={'agenda-row' + (selected === ds ? ' on' : '') + (ds === hariIni ? ' hari-ini' : '')} onClick={() => setSelected(ds)}>
                <span className="agenda-tgl"><b>{parseYmd(ds).getDate()}</b><small>{HARI_PEND[(parseYmd(ds).getDay() + 6) % 7]}</small></span>
                <span className="agenda-isi">
                  {ts.map(t => <span key={'t' + t.id} className="agenda-chip task" style={{ '--c': find(t.mk)[2] }}>{find(t.mk)[1]} · {t.name}</span>)}
                  {ns.map(n => <span key={'n' + n.id} className={'agenda-chip note' + (n.done ? ' selesai' : '')} style={{ '--note': NOTE_WARNA[n._c][1] }}>{n.text}</span>)}
                </span>
              </button>
            })}</div>}
      </details>
    </section>

    {terbang && <div
      key={terbang.key}
      className="note-terbang"
      aria-hidden="true"
      style={{
        left: terbang.startL + 'px',
        top: terbang.startT + 'px',
        width: terbang.cw + 'px',
        height: terbang.ch + 'px',
        '--note': terbang.warna,
        '--dx': terbang.dx + 'px',
        '--dy': terbang.dy + 'px',
        '--s': terbang.s,
      }}
    >
      <p>{terbang.text}</p>
    </div>}
  </>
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

function ToDo({ tasks, setTasks }) {
  const [sub, setSub] = useState('Proyek')
  return <><div className="filter">{['Proyek', 'Saku'].map(t => <button key={t} aria-pressed={sub === t} onClick={() => setSub(t)}>{t}</button>)}</div>{sub === 'Proyek' ? <Todo tasks={tasks} setTasks={setTasks} /> : <Saku />}</>
}

const KEYS = ['rs_profil', 'saku', 'todos', 'xp', 'tasks', 'cards', 'visit', 'nilai', 'rs_theme']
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
      const cek = { rs_profil: v => objek(v) && typeof v.nama === 'string', saku: v => objek(v) && Number.isFinite(v.budget) && Array.isArray(v.items), xp: Number.isFinite, tasks: Array.isArray, cards: Array.isArray, todos: Array.isArray, visit: objek, nilai: objek, rs_theme: v => v === 'dark' || v === 'light' }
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

function Nilai({ onPoint }) {
  const [n, setN] = useSaved('nilai', { tugas: 80, bt: 20, uts: 70, bu: 30, ba: 50, target: 80 })
  const need = (n.target - (n.tugas * n.bt + n.uts * n.bu) / 100) / (n.ba / 100)
  const [end, setEnd] = useState(null), [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => { setNow(Date.now()); if (Date.now() >= end) { clearInterval(t); setEnd(null); onPoint(50); setUsai(true); bunyi(); navigator.vibrate?.([300, 200, 300]) } }, 500)
    return () => clearInterval(t)
  }, [end])
  const alarm = useRef(null), [usai, setUsai] = useState(false)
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
  const mulai = () => { setUsai(false); setNow(Date.now()); if (end) { alarm.current?.close(); alarm.current = null; setEnd(null) } else { siap(); setEnd(Date.now() + 15e5) } }
  const s = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 1500
  const f = (k, label) => <label>{label}<input type="number" value={n[k]} onChange={e => setN({ ...n, [k]: +e.target.value })} /></label>
  return <><section><h2>Target nilai UAS</h2><div className="grid">{f('tugas', 'Nilai tugas')}{f('bt', 'Bobot tugas %')}{f('uts', 'Nilai UTS')}{f('bu', 'Bobot UTS %')}{f('ba', 'Bobot UAS %')}{f('target', 'Target akhir')}</div>
    <h3>{n.bt + n.bu + n.ba !== 100 || n.ba <= 0 ? 'Total bobot harus 100%.' : need > 100 ? 'Target belum terjangkau, butuh ' + need.toFixed(1) : need <= 0 ? 'Target sudah aman.' : 'Kamu butuh minimal ' + need.toFixed(1) + ' di UAS.'}</h3></section>
    <section><h2>Fokus 25 menit</h2><div className="timer">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</div>
      <button onClick={mulai}>{end ? 'Batalkan' : 'Mulai fokus'}</button>
      <button onClick={bunyi}>Tes bunyi</button>
      {usai && <p className="alert" role="status">Sesi fokus selesai. +50 poin, istirahat 5 menit.</p>}</section></>
}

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
  const [docs, setDocs] = useState([]), [docErr, setDocErr] = useState(false)
  const loadDocs = () => db('readonly', s => s.getAll()).then(r => { setDocs(r); setDocErr(false); return r }).catch(err => { setDocErr(true); throw err })
  const point = v => setXp(x => x + v)
  useEffect(() => { loadDocs().catch(() => {}); navigator.storage?.persist?.() }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    const y = new Date(); y.setDate(y.getDate() - 1)
    if (visit.last !== day()) setVisit({ last: day(), streak: visit.last === day(y) ? visit.streak + 1 : 1 })
  }, [])
  const pilihMatkul = n => { setF(n); document.getElementById('gudang')?.scrollIntoView({ behavior: 'smooth' }) }
  const bukaKartu = n => { setKartuF(n); setTab('Kartu'); window.scrollTo({ top: 0 }) }
  const bukaTugas = n => { setJadwalF(n); setTab('Jadwal'); window.scrollTo({ top: 0 }) }
  const adaUmum = docs.some(d => find(d.mk)[0] === 'Umum') || cards.some(c => find(c.mk)[0] === 'Umum') || tasks.some(t => find(t.mk)[0] === 'Umum')
  const daftarMatkul = adaUmum ? [...MATKUL, ['Umum', 'UMM', '#8B98B1']] : MATKUL
  const soon = tasks.filter(t => daysLeft(t.date) >= 0 && daysLeft(t.date) <= 3)
  return <><style>{CSS}</style><Sky />
    <div className="app" inert={warm || perluProfil ? '' : undefined}><aside><h1>Ruang Sipil</h1><button className="akun" aria-label="Edit profil" onClick={() => setUbah(true)}><Avatar p={profil} /><b>{profil?.nama}</b></button><p><b>{Math.floor(xp / 50)} lantai</b><br />{50 - xp % 50} poin lagi</p><p>Streak {visit.streak} hari</p>
      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Tema terang' : 'Tema gelap'}</button>
      <button onClick={() => setWarm(true)}>Daily Warmup</button>
      <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); window.scrollTo({ top: 0 }) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[TABS.indexOf(t)]} /></svg>{t}</button>)}</nav></aside>
      <main>{tab === 'Materi' && <><Hero go={t => t === 'Kartu' ? bukaKartu('Semua') : setTab(t)} profil={profil} /><div className="stats">
          {[['Streak', visit.streak + ' hari', () => setTab('Materi')], ['Kartu hari ini', cards.filter(c => c.due <= day()).length, () => bukaKartu('Semua')], ['Deadline dekat', soon.length, () => bukaTugas('Semua')], ['Total poin', xp, () => setTab('Nilai')]].map(([k, v, go]) =>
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
        {tab === 'Kartu' && <Kartu cards={cards} setCards={setCards} onPoint={point} f={kartuF} setF={setKartuF} />}{tab === 'Lab' && <Lab />}{tab === 'To-Do' && <ToDo tasks={tasks} setTasks={setTasks} />}
        <div hidden={tab !== 'Nilai'}><Nilai onPoint={point} /><Backup /></div></main></div><Intro />{perluProfil && <Profil awal={profil?.nama ? profil : null} onSimpan={p => { setProfil(p); setUbah(false) }} onBatal={profil?.nama ? () => setUbah(false) : null} />}{warm && <Quiz cards={cards} onDone={() => setWarm(false)} onPoint={point} />}</>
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
input,button{font:inherit;padding:11px 18px;margin:4px 6px 4px 0;border:2px solid var(--line);border-radius:14px;max-width:100%}
button{background:var(--lime);border-color:transparent;border-radius:99px;font-weight:700;cursor:pointer;transition:transform .18s cubic-bezier(.3,1.8,.5,1),filter .18s}
button:hover:not(:disabled){transform:translateY(-3px) scale(1.03);filter:brightness(1.05)}button:active:not(:disabled){transform:scale(.94)}
button:focus-visible,input:focus-visible{outline:3px solid var(--coral);outline-offset:2px}input:focus{border-color:var(--blue)}
.search{width:100%;font-size:19px;margin-bottom:18px;padding:16px 22px}
.row{display:block;flex:1;width:100%;text-align:left;border-radius:14px;font-weight:400;overflow-wrap:anywhere}.row b,.row span{display:block}
button.row:hover{transform:translateX(6px)!important}.line{display:flex;align-items:center;flex-wrap:wrap}.link{background:none;color:inherit;text-decoration:underline}
.urgent{border-left:6px solid var(--coral);padding:10px 14px}.alert{background:var(--coral);color:var(--ink);font-weight:700;padding:12px 18px;border-radius:16px;margin-bottom:16px}
.flash{animation:flip .4s both}iframe{width:100%;height:70vh;border:0}svg{width:100%}label{display:block}label input{display:block;width:100%}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.timer{font-size:72px}
.gate{position:fixed;inset:0;z-index:50;display:flex;overflow-y:auto;overscroll-behavior:contain;background:var(--blue);padding:16px}.sheet{background:var(--card);box-shadow:0 14px 40px #2448ff14;border-radius:32px;padding:30px;max-width:520px;width:100%;animation:rise .6s both}
.opt{display:block;width:100%}.opt.right{background:var(--lime);animation:pop .4s}.opt.wrong{background:var(--coral);animation:shake .4s}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}@keyframes draw{from{stroke-dashoffset:1}}@keyframes flip{from{transform:rotateX(-70deg);opacity:0}}
@keyframes pop{50%{transform:scale(1.05)}}@keyframes shake{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
@media(max-width:700px){.app{display:block}aside{position:static;height:auto}main{padding:12px}nav{grid-template-columns:repeat(3,1fr)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

.sheet{color:var(--text)}
input{background:var(--card);color:var(--text);min-height:46px;font-size:16px}button{min-height:44px;color:var(--ink)}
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
section,.hero{padding:18px;border-radius:22px}input:not([type=checkbox]),section>button,.flash button{width:100%;margin-right:0}.hero svg{display:none}iframe{height:60vh}}
select{font:inherit;font-size:16px;min-height:46px;padding:8px 12px;margin:4px 6px 4px 0;border-radius:14px;background:var(--card);color:var(--text);border:2px solid var(--line);max-width:100%}
.badge{display:inline-flex;align-items:center;gap:6px;border:1px solid;border-radius:99px;padding:1px 9px;font:13px 'JetBrains Mono',monospace;color:var(--text)}.badge i{width:8px;height:8px;border-radius:50%}
.filter{display:flex;gap:6px;overflow-x:auto;padding:4px 0 12px}.filter button{white-space:nowrap;flex:none;margin:0}button[aria-pressed=false]{background:var(--soft);color:var(--text)}
.kanvas{display:block;max-width:520px;margin:auto;touch-action:none;font-weight:700}.rumus,.timer,.stats b{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.rumus{background:var(--soft);padding:4px 14px;border-radius:14px;overflow-x:auto}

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
.tembok{display:flex;flex-wrap:wrap-reverse;gap:4px;margin-bottom:14px}
.tembok i{width:46px;height:18px;border:1.5px dashed var(--line);border-radius:4px}.tembok i.isi{border:0;background:linear-gradient(#e8825f,#c85a3a);animation:pasang .5s cubic-bezier(.3,1.8,.5,1)}
@keyframes pasang{from{translate:0 -30px;opacity:0}}@keyframes cap{from{scale:2.5;opacity:0}}
.tempel{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:18px;margin:18px 0 10px}
.catatan{position:relative;display:flex;flex-direction:column;justify-content:space-between;min-height:152px;padding:24px 13px 10px;color:#2b2414;background:var(--note,#ffe970);box-shadow:0 12px 18px #0004,inset 0 1px 0 #ffffffa8;border:1px solid #00000018;border-radius:3px 3px 24px 3px;rotate:var(--rot,-2deg);cursor:grab;transition:rotate .2s,translate .2s,box-shadow .2s,outline-color .2s;animation:tempelkan .42s cubic-bezier(.3,1.8,.5,1)}
.catatan:active{cursor:grabbing}
.catatan:hover{rotate:0deg;translate:0 -4px}
.catatan:before{content:'';position:absolute;top:-9px;left:50%;translate:-50% 0;width:62px;height:19px;background:#ffffff9e;box-shadow:0 1px 4px #0002;rotate:-3deg;pointer-events:none}
.catatan p{margin:0 0 8px;font-weight:700;font-size:14px;line-height:1.35;overflow-wrap:anywhere}.catatan.beres p{text-decoration:line-through;opacity:.55}
.catatan .buang{position:absolute;top:2px;right:2px;background:none;color:#2b2414;box-shadow:none;min-height:30px;padding:4px 8px;margin:0;font-size:13px}
.catatan em{align-self:center;font:800 14px 'JetBrains Mono',monospace;color:#c81e1e;border:3px double;border-radius:6px;padding:2px 8px;rotate:-10deg;margin-bottom:8px;animation:cap .4s}
@keyframes tempelkan{from{scale:1.25;opacity:0}}
.gulir{overflow:hidden;padding:8px 0 14px;mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.gulir>div{display:flex;width:max-content;animation:gulir 28s linear infinite}.gulir>div>div{display:flex;gap:10px;padding-right:10px}
.gulir:hover>div,.gulir:active>div,.gulir:focus-within>div{animation-play-state:paused}
.gulir button{margin:0;white-space:nowrap;border:2px solid var(--c)}.gulir button:nth-child(odd){rotate:-2deg}.gulir button:nth-child(even){rotate:2deg}
@keyframes gulir{to{transform:translateX(-50%)}}
.gate .sheet{margin:auto}summary{cursor:pointer;min-height:44px;font-weight:700}
@media(max-width:700px),(prefers-reduced-motion:reduce){.gulir{overflow-x:auto;mask-image:none}.gulir>div{animation:none}.gulir>div>div[aria-hidden=true]{display:none}}
.angka{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.angka p{margin:8px 0;background:var(--soft);border-radius:14px;padding:10px 12px}
.angka b{display:block;font-size:20px;overflow-wrap:anywhere}.angka b,.rekap b,.nominal{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}.minus{color:var(--coral)}
.meter{height:12px;border-radius:99px;background:var(--soft);overflow:hidden}.meter i{display:block;height:100%;max-width:100%;background:var(--grafik)}.meter i.lewat{background:var(--coral)}
.rekap{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin-bottom:12px}.rekap .meter{grid-column:1/-1}.line .row{min-width:140px}.nominal{margin:0 8px}
@media(max-width:700px){form select,form button[type=submit]{width:100%;margin-right:0}}
/* liquid glass */
:root{--kaca:rgba(24,30,54,.48);--kilau:inset 0 1px 0 #ffffff4d,inset 0 -1px 0 #ffffff14,0 18px 50px #00000040;--tepi:#ffffff26;--blur:blur(26px) saturate(190%)}
:root[data-theme=light]{--kaca:rgba(255,255,255,.46);--kilau:inset 0 1px 0 #fff,inset 0 -1px 0 #ffffff80,0 18px 50px #1c3a7a1f;--tepi:#ffffffb3}
body,input,button,select{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Plus Jakarta Sans',system-ui,sans-serif}
h1,h2,h3,.judul h2,.matkul-info b,.stats b{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:-.035em;font-weight:800}
.sky:after{content:'';position:absolute;inset:-25%;background:radial-gradient(circle at 25% 30%,#0a84ff80,transparent 24%),radial-gradient(circle at 75% 40%,#bf5af266,transparent 24%),radial-gradient(circle at 45% 78%,#ff375f59,transparent 22%),radial-gradient(circle at 80% 80%,#64d2ff66,transparent 22%);animation:alir 18s ease-in-out infinite alternate}
@keyframes alir{50%{transform:translate(8%,-6%) rotate(20deg) scale(1.12)}100%{transform:translate(-8%,7%) rotate(-18deg)}}
section,.stats button,.sheet,.judul{background:var(--kaca);-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);border:1px solid var(--tepi);box-shadow:var(--kilau);border-radius:30px}
.judul{padding:14px 22px}.stats button{border-radius:24px}
input,select,.search{background:var(--kaca);border:1px solid var(--tepi);box-shadow:inset 0 1px 3px #0000001f;border-radius:18px}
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

/* section khusus daftar mata kuliah & materi berjejer ke bawah */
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

/* ---------- To-Do Sticky Notes & Kalender Papan Bulan ---------- */
.proyek{border:1.5px dashed color-mix(in srgb,#f5a623 62%,var(--tepi))}
.proyek-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.proyek-top h2{margin:0 0 4px}.proyek-top p{margin:0;font-size:14px;opacity:.82}
.proyek-form{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:16px}
.proyek-input{flex:1 1 240px;margin:0}
.proyek-tgl{flex:0 1 170px;margin:0}
.proyek-form button[type=submit]{margin:0;white-space:nowrap}
.warna-pilih{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:99px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi)}
.warna-dot{width:24px;height:24px;min-height:24px;padding:0;margin:0;border-radius:50%;background:var(--note);border:2px solid #0002;box-shadow:none}
.warna-dot.on{outline:2.5px solid #0a84ff;outline-offset:2px;transform:scale(1.08)}
.warna-dot:hover:not(:disabled){transform:scale(1.16);filter:none}

.meja-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--tepi)}
.meja-head h3{margin:0;font-size:18px}
.meja-tabs{display:flex;gap:6px;flex-wrap:wrap}
.meja-tabs button{margin:0;min-height:36px;padding:6px 12px;font-size:13px}
.meja-kosong{margin:14px 0 8px;font-size:14px;opacity:.78}
.meja-hint{margin:4px 0 0;opacity:.7}

.catatan.diangkat{rotate:0deg!important;translate:0 -10px;scale:1.05;z-index:4;box-shadow:0 22px 40px #0006,0 0 0 3px #0a84ff}
.catatan-aksi{display:flex;gap:5px;flex-wrap:wrap;margin-top:4px}
.catatan-aksi button{margin:0;flex:1 1 auto;min-height:32px;padding:5px 8px;border-radius:10px;font-size:12px;font-weight:700;background:#ffffffb8;color:#2b2414;box-shadow:0 1px 3px #0002;border:1px solid #00000014}
.catatan-aksi button:hover:not(:disabled){transform:translateY(-1px);background:#fff;filter:none}
.catatan-aksi button.tempel-btn[aria-pressed=true]{background:#0a84ff;color:#fff;border-color:transparent}
.pin-tgl{align-self:flex-start;margin:0 0 6px;padding:3px 8px;min-height:24px;border-radius:8px;background:#00000014;color:#2b2414;box-shadow:none;font:700 11px 'JetBrains Mono',monospace}
.pin-tgl:hover:not(:disabled){background:#00000024;transform:none;filter:none}

.tempel-banner{position:sticky;top:12px;z-index:18;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px;padding:12px 16px;border-radius:18px;background:linear-gradient(125deg,#0a84ff,#5e5ce6);color:#fff;border:1px solid #ffffff55;box-shadow:0 14px 32px #0a84ff44;animation:rise .25s both}
.tempel-banner span{font-size:14px;min-width:0;overflow-wrap:anywhere}
.tempel-banner button{margin:0;min-height:36px;padding:6px 14px;background:#fffffff0;color:#0a64d8;box-shadow:none;font-size:13px}

/* Papan Kalender Blueprint */
.kal-sec{scroll-margin-top:68px;background-image:linear-gradient(color-mix(in srgb,var(--text) 4%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--text) 4%,transparent) 1px,transparent 1px);background-size:28px 28px}
.kal-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.kal-bulan small{font:700 11px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.12em;opacity:.7}
.kal-bulan h2{margin:2px 0 0;font-size:clamp(26px,4.5vw,38px);line-height:1}
.kal-bulan h2 span{font-family:'JetBrains Mono',monospace;font-size:.65em;opacity:.65;letter-spacing:0;margin-left:4px}
.kal-nav{display:flex;align-items:center;gap:6px}
.kal-nav button{margin:0;min-height:38px;min-width:38px;padding:6px 12px;border-radius:14px;font-size:18px;line-height:1;background:color-mix(in srgb,var(--soft) 80%,transparent);color:var(--text);border:1px solid var(--tepi);box-shadow:none}
.kal-nav button.kal-today{font-size:13px;padding:6px 14px}

.kal-meta{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--tepi)}
.kal-stats{display:flex;gap:8px;flex-wrap:wrap}
.kal-stat{display:inline-flex;align-items:baseline;gap:5px;padding:5px 11px;border-radius:99px;font-size:12.5px;background:color-mix(in srgb,var(--soft) 78%,transparent);border:1px solid var(--tepi)}
.kal-stat b{font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums;font-size:14px}
.kal-filter{display:flex;gap:6px}
.kal-filter button{margin:0;min-height:34px;padding:5px 12px;font-size:12.5px}

.kal-hari,.kal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.kal-hari{margin-bottom:6px}
.kal-hari span{text-align:center;font:700 11px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;opacity:.7;padding:4px 0}
.kal-hari span.akhir{color:#fb923c;opacity:.92}

.kal-cell{position:relative;display:flex;flex-direction:column;justify-content:flex-start;min-width:0;min-height:92px;padding:6px 6px 8px;border-radius:14px;background:color-mix(in srgb,var(--card) 58%,transparent);border:1px solid color-mix(in srgb,var(--text) 11%,transparent);color:var(--text);text-align:left;cursor:pointer;user-select:none;transition:border-color .18s,background .18s,box-shadow .18s,transform .18s}
.kal-cell.akhir{background-image:repeating-linear-gradient(-45deg,transparent,transparent 6px,color-mix(in srgb,var(--text) 4.5%,transparent) 6px,color-mix(in srgb,var(--text) 4.5%,transparent) 12px)}
.kal-cell.luar{opacity:.42}
.kal-cell:hover{border-color:color-mix(in srgb,#38bdf8 60%,transparent);background-color:color-mix(in srgb,#0a84ff 10%,var(--card))}
.kal-cell:focus-visible{outline:3px solid var(--coral);outline-offset:1px}
.kal-cell.hari-ini{border-color:#0a84ff;background-color:color-mix(in srgb,#0a84ff 14%,var(--card))}
.kal-cell.hari-ini .cal-num{background:#0a84ff;color:#fff;padding:1px 6px;border-radius:99px}
.kal-cell.dipilih{border-color:#38bdf8;box-shadow:inset 0 0 0 1.5px #38bdf8,0 8px 20px #0a84ff24}
.kal-cell.target{border:1.5px dashed #f5a623;animation:kedipTarget 1.2s ease-in-out infinite}
.kal-cell.drag-over{background-color:#f5a6232e!important;border:2px dashed #f5a623!important;transform:scale(1.03);z-index:2}
@keyframes kedipTarget{50%{border-color:#38bdf8;background-color:color-mix(in srgb,#0a84ff 16%,var(--card))}}

.kal-cell.baru-tempel:after{content:'';position:absolute;inset:-2px;border-radius:16px;border:2.5px solid #ffe970;pointer-events:none;animation:ringTempel .55s ease-out both}
.kal-cell.baru-tempel.delay:after{animation-delay:.42s}
@keyframes ringTempel{0%{opacity:1;transform:scale(.92)}100%{opacity:0;transform:scale(1.16)}}

.cal-top{display:flex;align-items:center;justify-content:space-between;gap:2px;margin-bottom:4px}
.cal-num{font:700 12px 'JetBrains Mono',monospace;font-variant-numeric:tabular-nums;line-height:1.25}
.cal-more{font:700 10px 'JetBrains Mono',monospace;padding:1px 4px;border-radius:6px;background:color-mix(in srgb,var(--text) 14%,transparent)}
.cal-items{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}

.mini-note{display:block;position:relative;padding:2.5px 5px;border-radius:3px 3px 8px 3px;background:var(--note,#ffe970);color:#2b2414;font-size:10.5px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;rotate:var(--rot,-1.5deg);box-shadow:0 2px 4px #0003;border:1px solid #00000018;cursor:grab}
.mini-note:before{content:'';position:absolute;top:-2px;left:50%;translate:-50% 0;width:16px;height:4px;background:#ffffff9e;pointer-events:none}
.mini-note.selesai{text-decoration:line-through;opacity:.55}
.mini-note.baru{animation:capTempel .36s cubic-bezier(.22,1.6,.4,1) both}
.mini-note.baru-delay{animation:capTempel .36s cubic-bezier(.22,1.6,.4,1) .44s both}
@keyframes capTempel{0%{opacity:0;transform:scale(1.9) rotate(-14deg)}60%{opacity:1;transform:scale(.94) rotate(2deg)}100%{opacity:1;transform:scale(1) rotate(0)}}

.mini-task{display:flex;align-items:center;gap:3px;padding:2px 4px;border-radius:5px;border-left:3px solid var(--c);background:color-mix(in srgb,var(--c) 24%,var(--card));color:var(--text);font-size:10px;line-height:1.2;white-space:nowrap;overflow:hidden}
.mini-task.mendesak{border-left-color:var(--coral);background:color-mix(in srgb,var(--coral) 26%,var(--card))}
.mini-task i{flex:none;font:700 8.5px 'JetBrains Mono',monospace;font-style:normal;opacity:.85}
.mini-task span{overflow:hidden;text-overflow:ellipsis}

.cal-load{height:3px;margin-top:5px;border-radius:99px;background:color-mix(in srgb,var(--text) 10%,transparent);overflow:hidden}
.cal-load i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22c55e,#38bdf8)}
.cal-load i.tugas-bar{background:linear-gradient(90deg,#fb923c,#ff6a4d)}

.kal-legend{display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;font-size:12px;opacity:.8}
.kal-legend span{display:inline-flex;align-items:center;gap:6px}
.kal-legend i{display:inline-block;width:12px;height:10px;border-radius:3px}
.lg-note{background:#ffe970;rotate:-6deg;border:1px solid #0002}
.lg-task{background:#fb923c}
.lg-today{background:#0a84ff;border-radius:99px!important}

/* Detail Tanggal */
.det-card{margin-top:16px;padding:16px;border-radius:22px;background:color-mix(in srgb,var(--soft) 72%,transparent);border:1px solid var(--tepi)}
.det-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--tepi)}
.det-head h3{margin:0 0 2px;font-size:19px}
.det-head small{font-size:12.5px;opacity:.76}
.det-badge{padding:4px 10px;border-radius:99px;font:700 11.5px 'JetBrains Mono',monospace;background:color-mix(in srgb,var(--text) 10%,transparent);border:1px solid var(--tepi)}
.det-badge.ini{background:#0a84ff;color:#fff;border-color:transparent}
.det-badge.dekat{background:var(--coral);color:#111a3a;border-color:transparent}
.det-group{margin-top:12px}.det-group h4{margin:0 0 8px;font:700 12px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;opacity:.72}
.det-task-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;margin-bottom:6px;border-radius:12px;background:color-mix(in srgb,var(--c) 12%,var(--card));border:1px solid var(--tepi);border-left:4px solid var(--c)}
.det-task-aksi{display:flex;gap:8px}.det-task-aksi .link{margin:0;padding:4px 8px;min-height:32px;font-size:13px}
.det-notes{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px}
.det-note{min-height:118px;cursor:default}
.det-kosong{margin:12px 0;font-size:13.5px;opacity:.76}
.det-form{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--tepi)}
.det-form input{flex:1 1 200px;margin:0}
.det-form button{margin:0;white-space:nowrap}

/* Daftar Agenda 1 Bulan */
.agenda-bln{margin-top:14px;padding-top:10px;border-top:1px solid var(--tepi)}
.agenda-bln summary{display:flex;align-items:center;font-size:14px}
.agenda-list{display:flex;flex-direction:column;gap:7px;margin-top:8px}
.agenda-row{display:flex;align-items:flex-start;gap:10px;width:100%;margin:0;padding:8px 10px;text-align:left;border-radius:14px;background:color-mix(in srgb,var(--card) 62%,transparent);color:var(--text);border:1px solid var(--tepi);box-shadow:none;min-height:46px}
.agenda-row:hover:not(:disabled){transform:translateX(3px);filter:none;border-color:#38bdf8}
.agenda-row.on{border-color:#38bdf8;background:color-mix(in srgb,#0a84ff 14%,var(--card))}
.agenda-row.hari-ini .agenda-tgl{background:#0a84ff;color:#fff}
.agenda-tgl{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:42px;padding:4px 0;border-radius:10px;background:color-mix(in srgb,var(--soft) 85%,transparent);font-family:'JetBrains Mono',monospace;line-height:1.1}
.agenda-tgl b{font-size:15px}.agenda-tgl small{font-size:9.5px;opacity:.78;text-transform:uppercase}
.agenda-isi{display:flex;flex-wrap:wrap;gap:5px;min-width:0;align-items:center;padding-top:2px}
.agenda-chip{padding:3px 8px;border-radius:8px;font-size:12px;font-weight:700;line-height:1.25;max-width:100%;overflow-wrap:anywhere}
.agenda-chip.note{background:var(--note,#ffe970);color:#2b2414;border:1px solid #00000018}
.agenda-chip.note.selesai{text-decoration:line-through;opacity:.55}
.agenda-chip.task{background:color-mix(in srgb,var(--c) 24%,var(--card));border-left:3px solid var(--c);color:var(--text)}

/* Clone animasi sticky note terbang & menempel ke kalender */
.note-terbang{position:fixed;z-index:90;pointer-events:none;margin:0;padding:14px 12px 10px;border-radius:3px 3px 20px 3px;background:var(--note,#ffe970);color:#2b2414;border:1px solid #0002;overflow:hidden;transform-origin:center center;animation:tempelTerbang .62s cubic-bezier(.2,.9,.28,1.08) forwards}
.note-terbang:before{content:'';position:absolute;top:-7px;left:50%;translate:-50% 0;width:46px;height:14px;background:#ffffffb3;box-shadow:0 1px 3px #0002;rotate:-3deg}
.note-terbang p{margin:0;font-size:12.5px;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
@keyframes tempelTerbang{
  0%{transform:translate(0,0) scale(1) rotate(-4deg);opacity:1;box-shadow:0 12px 20px #0004}
  38%{transform:translate(calc(var(--dx) * .48),calc(var(--dy) * .35 - 52px)) scale(1.12) rotate(10deg);box-shadow:0 34px 55px #0005}
  78%{transform:translate(var(--dx),var(--dy)) scale(var(--s,.46)) rotate(-10deg);opacity:1;box-shadow:0 18px 28px #0004}
  90%{transform:translate(var(--dx),var(--dy)) scale(calc(var(--s,.46) * 1.15)) rotate(-2deg);opacity:1}
  100%{transform:translate(var(--dx),var(--dy)) scale(var(--s,.46)) rotate(-2deg);opacity:0}
}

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
  .proyek-tgl{flex:1 1 100%}
  .kal-hari,.kal-grid{gap:3px}
  .kal-cell{min-height:58px;padding:4px 2px 5px;border-radius:10px}
  .cal-num{font-size:11px}
  .cal-more{font-size:8.5px;padding:0 3px}
  .mini-note{font-size:8.5px;padding:1.5px 3px;rotate:0deg;border-radius:3px}
  .mini-note:before{display:none}
  .mini-task{font-size:8px;padding:1.5px 2px;border-left-width:2px}
  .mini-task span{display:none}
  .det-notes{grid-template-columns:1fr 1fr;gap:10px}
  .det-form button{width:100%}
  .tempel{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
}
`
