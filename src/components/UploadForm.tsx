"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"

export default function UploadForm({ maksMb, tutup }: { maksMb: number; tutup: string }) {
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState(0)
  const [pesan, setPesan] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [kirim, setKirim] = useState(false)
  const [mode, setMode] = useState<"berkas" | "tautan">("berkas")
  const [tautan, setTautan] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const pilih = (f: File | null) => {
    setError(null)
    setPesan(null)
    if (!f) return setFile(null)
    if (f.size > maksMb * 1024 * 1024) {
      setFile(null)
      setError(`Berkas ${(f.size / 1048576).toFixed(1)} MB melebihi batas ${maksMb} MB.`)
      return
    }
    setFile(f)
  }

  const unggah = () => {
    if (!file) return
    setKirim(true)
    setError(null)
    setPesan(null)
    setProgress(0)

    const fd = new FormData()
    fd.append("berkas", file)
    const xhr = new XMLHttpRequest()
    xhr.open("POST", "/api/unggah")
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      setKirim(false)
      let j: any = {}
      try { j = JSON.parse(xhr.responseText) } catch { /* abaikan */ }
      if (xhr.status >= 200 && xhr.status < 300 && j.ok) {
        setPesan(`Berkas terkirim: ${j.nama}`)
        setFile(null)
        if (inputRef.current) inputRef.current.value = ""
        router.refresh()
      } else {
        setError(j.error ?? `Gagal mengunggah (kode ${xhr.status}).`)
      }
    }
    xhr.onerror = () => { setKirim(false); setError("Koneksi terputus saat mengunggah.") }
    xhr.send(fd)
  }

  const kirimTautan = async () => {
    const url = tautan.trim()
    if (!url) return
    setKirim(true)
    setError(null)
    setPesan(null)
    const fd = new FormData()
    fd.append("tautan", url)
    try {
      const r = await fetch("/api/unggah", { method: "POST", body: fd })
      let j: any = {}
      try { j = await r.json() } catch { /* abaikan */ }
      if (r.ok && j.ok) {
        setPesan(`Tautan terkirim: ${j.tautan}`)
        setTautan("")
        router.refresh()
      } else {
        setError(j.error ?? `Gagal mengirim tautan (kode ${r.status}).`)
      }
    } catch {
      setError("Koneksi terputus saat mengirim tautan.")
    } finally {
      setKirim(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Jenis pengumpulan">
        {(
          [
            ["berkas", "Unggah berkas"],
            ["tautan", "Kirim tautan"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m)
              setError(null)
              setPesan(null)
            }}
            className={
              "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition " +
              (mode === m
                ? "bg-[#115e59] text-white shadow-sm"
                : "bg-[#d2dbe6] text-[#475569] hover:bg-[#b7c2cf]")
            }
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "berkas" ? (
        <div className="space-y-3 rounded-xl border border-dashed border-[#a7b5c4] bg-[#dbe3ec] p-6 text-center">
          <input
            ref={inputRef}
            type="file"
            onChange={(e) => pilih(e.target.files?.[0] ?? null)}
            className="block w-full text-[13px] text-[#334155] file:mr-3 file:rounded-lg file:border-0 file:bg-[#334155] file:px-3 file:py-2 file:text-[13px] file:font-semibold file:text-white"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.rar,.jpg,.jpeg,.png,.mp4,.txt"
          />
          <p className="text-[12px] text-[#3f4a58]">
            Maksimal {maksMb} MB. PDF, dokumen, gambar, arsip, atau video pendek.
            {tutup ? ` Batas pengumpulan: ${tutup}.` : ""}
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-dashed border-[#a7b5c4] bg-[#dbe3ec] p-6">
          <label htmlFor="tautan" className="block text-[12px] font-semibold text-[#334155]">
            Tautan karya
          </label>
          <input
            id="tautan"
            type="url"
            inputMode="url"
            value={tautan}
            onChange={(e) => setTautan(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-[#b7c2cf] px-3 py-2 text-[13px] text-[#0f172a] focus:border-[#0f5f58] focus:outline-none focus:ring-2 focus:ring-[#6ccbb7]"
          />
          <p className="text-[12px] text-[#3f4a58]">
            Bisa Google Drive, YouTube, atau situs lain. Pastikan tautan bisa dibuka guru (akses
            &ldquo;siapa saja yang punya tautan&rdquo;).{tutup ? ` Batas pengumpulan: ${tutup}.` : ""}
          </p>
        </div>
      )}

      {mode === "berkas" && file && (
        <p className="text-[13px] text-[#334155]">
          Dipilih: <strong className="break-all text-[#0f172a]">{file.name}</strong> ({(file.size / 1048576).toFixed(2)} MB)
        </p>
      )}

      {mode === "berkas" && kirim && (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-[#b7c2cf]">
            <div className="h-full bg-[#115e59] transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[12px] text-[#3f4a58]">Mengunggah… {progress}%</p>
        </div>
      )}

      {pesan && (
        <div className="rounded-lg border border-[#98dcb0] bg-[#dcede2] p-3 text-[13px] text-[#14532d]">{pesan}</div>
      )}
      {error && (
        <div className="rounded-lg border border-[#e9adad] bg-[#f9dede] p-3 text-[13px] text-[#991b1b]">{error}</div>
      )}

      {mode === "berkas" ? (
        <button
          type="button"
          onClick={unggah}
          disabled={!file || kirim}
          className="rounded-lg bg-[#115e59] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0c4a44] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {kirim ? "Mengunggah…" : "Kirim berkas"}
        </button>
      ) : (
        <button
          type="button"
          onClick={kirimTautan}
          disabled={!tautan.trim() || kirim}
          className="rounded-lg bg-[#115e59] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0c4a44] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {kirim ? "Mengirim…" : "Kirim tautan"}
        </button>
      )}
    </div>
  )
}
