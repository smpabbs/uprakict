"use client"

import { useMemo, useState } from "react"

interface SlotInfo {
  kunci: string
  tingkat: string
  target: "ICT" | "NONICT"
  label: string
}

interface IsiSlot {
  judul?: string
  fileId?: string
  fileName?: string
  lampiran?: { id: string; name: string } | null
  buka?: string
  updated_at?: string
  oleh?: string
}

const namaTarget = (t: "ICT" | "NONICT") => (t === "ICT" ? "ICT" : "Non-ICT (TCP/VCP)")

/** ISO +07:00 → nilai input datetime-local dalam WIB. */
function keInputLokal(iso?: string): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const bagian = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d)
  const ambil = (tipe: string) => bagian.find((b) => b.type === tipe)?.value ?? ""
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}T${ambil("hour")}:${ambil("minute")}`
}

function labelBukaLokal(iso?: string): string {
  if (!iso) return "Belum dijadwalkan"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "Belum dijadwalkan"
  return (
    d.toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB"
  )
}

/**
 * Form unggah soal dengan pilihan kelas & progul yang benar-benar tersedia
 * untuk guru ini (diambil dari penugasan mengajar di LMS).
 */
export default function SoalForm({
  slots,
  peta,
  maksMb,
}: {
  slots: SlotInfo[]
  peta: Record<string, IsiSlot>
  maksMb: number
}) {
  const tingkatList = useMemo(
    () => [...new Set(slots.map((s) => s.tingkat))].sort((a, b) => Number(a) - Number(b)),
    [slots]
  )
  const [tingkat, setTingkat] = useState(tingkatList[0] ?? "")
  const targetList = useMemo(
    () => [...new Set(slots.filter((s) => s.tingkat === tingkat).map((s) => s.target))],
    [slots, tingkat]
  )
  const [target, setTarget] = useState<"ICT" | "NONICT">(targetList[0] ?? "ICT")

  const gantiTingkat = (nilai: string) => {
    setTingkat(nilai)
    const tersedia = [...new Set(slots.filter((s) => s.tingkat === nilai).map((s) => s.target))]
    if (!tersedia.includes(target)) setTarget(tersedia[0])
  }

  const kunci = `${tingkat}-${target}`
  const isi = peta[kunci]
  const labelSelect = "w-full rounded-lg border border-[#a7b5c4] bg-[#eef2f7] px-3 py-2 text-[13px] font-medium text-[#0f172a] focus:border-[#115e59] focus:outline-none focus:ring-2 focus:ring-[#6ccbb7]"

  return (
    <section className="rounded-2xl border border-[#b7c2cf] bg-[#eef2f7] p-5">
      <h2 className="text-base font-semibold text-[#0f172a]">Unggah soal</h2>
      <p className="mt-1 text-[12px] text-[#37424f]">
        Pilihan kelas dan progul diambil dari penugasan mengajar Anda di LMS. Soal yang diunggah
        hanya berlaku untuk siswa kelas {tingkat || "—"} progul {namaTarget(target)}.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#3f4a58]">
            Kelas / tingkat
          </label>
          <select value={tingkat} onChange={(e) => gantiTingkat(e.target.value)} className={labelSelect}>
            {tingkatList.map((t) => (
              <option key={t} value={t}>Kelas {t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#3f4a58]">
            Progul
          </label>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as "ICT" | "NONICT")}
            className={labelSelect}
          >
            {targetList.map((t) => (
              <option key={t} value={t}>{namaTarget(t)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-[#b7c2cf] bg-[#dbe3ec] px-4 py-3 text-[12px] text-[#334155]">
        <span className="font-semibold text-[#0f172a]">Slot tujuan: </span>
        Kelas {tingkat} · Progul {namaTarget(target)}
        <span className="ml-1 text-[#3f4a58]">({kunci})</span>
        {isi && (
          <>
            <span className="mx-2 text-[#a7b5c4]">|</span>
            {isi.updated_at
              ? `Terakhir diubah ${new Date(isi.updated_at).toLocaleString("id-ID")}${isi.oleh ? ` oleh ${isi.oleh}` : ""}`
              : "Belum diisi"}
          </>
        )}
      </div>

      {isi?.fileId && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b7c2cf] bg-[#e5ebf2] p-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-[#0f172a]">
              Soal saat ini: {isi.fileName || isi.judul}
            </p>
            <p className="mt-0.5 text-[11px] text-[#3f4a58]">
              {isi.buka ? `Dibuka ${labelBukaLokal(isi.buka)}` : "Belum dijadwalkan · tertutup untuk siswa"}
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href={`/api/berkas/${isi.fileId}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[#a7b5c4] px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#eef2f7]"
            >
              Lihat
            </a>
            <a
              href={`/api/berkas/${isi.fileId}?mode=unduh`}
              className="rounded-lg border border-[#a7b5c4] px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#eef2f7]"
            >
              Unduh
            </a>
          </div>
        </div>
      )}

      <form
        key={kunci}
        method="POST"
        action="/api/soal"
        encType="multipart/form-data"
        className="mt-4 space-y-3"
      >
        <input type="hidden" name="kunci" value={kunci} />
        <div className="rounded-xl border border-[#8fc9bb] bg-[#e1f1ec] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="buka"
              className="text-[12px] font-bold text-[#0f5f58]"
            >
              Jam buka soal
            </label>
            <span className="rounded-full bg-[#f0d59f] px-2.5 py-1 text-[10px] font-semibold text-[#7c2d12]">
              Wajib diisi
            </span>
          </div>
          <input
            id="buka"
            name="buka"
            type="datetime-local"
            required
            defaultValue={keInputLokal(isi?.buka)}
            className="mt-2 w-full rounded-lg border border-[#8fc9bb] bg-[#f7fbfa] px-3 py-2 text-[13px] font-medium text-[#0f172a] focus:border-[#115e59] focus:outline-none focus:ring-2 focus:ring-[#6ccbb7]"
          />
          <p className="mt-1.5 text-[11px] text-[#1f5f57]">
            Siswa baru bisa melihat soal mulai waktu ini (WIB). Tidak ada jam tutup.
          </p>
          <p className="mt-2 border-t border-dashed border-[#a9d6ca] pt-2 text-[11px] text-[#1f5f57]">
            Berlaku juga untuk soal yang sudah terunggah — tidak perlu unggah ulang berkas.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#3f4a58]">
            Judul (opsional)
          </label>
          <input
            name="judul"
            defaultValue={isi?.judul ?? ""}
            placeholder={`Ujian Praktik ICT Kelas ${tingkat}`}
            className="w-full rounded-lg border border-[#b7c2cf] px-3 py-2 text-[13px] focus:border-[#115e59] focus:outline-none focus:ring-2 focus:ring-[#6ccbb7]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#3f4a58]">
            Berkas soal (PDF)
          </label>
          <input
            type="file"
            name="berkas"
            accept="application/pdf,.pdf"
            className="block w-full rounded-lg border border-[#b7c2cf] px-3 py-2 text-[12px] file:mr-3 file:rounded-md file:border-0 file:bg-[#334155] file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-white"
          />
          <p className="mt-1 text-[11px] text-[#3f4a58]">
            Wajib PDF — tampil langsung di halaman siswa. Maks {maksMb} MB. Unggahan baru
            menggantikan soal lama di slot ini.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#3f4a58]">
            Lampiran (opsional)
          </label>
          <input
            type="file"
            name="lampiran"
            accept=".doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.zip,.txt,.pdf"
            className="block w-full rounded-lg border border-[#b7c2cf] px-3 py-2 text-[12px] file:mr-3 file:rounded-md file:border-0 file:bg-[#334155] file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-white"
          />
          {isi?.lampiran && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#dbe3ec] px-3 py-2 text-[12px]">
              <span className="min-w-0 truncate text-[#334155]">Lampiran: {isi.lampiran.name}</span>
              <div className="flex items-center gap-3">
                <a
                  href={`/api/berkas/${isi.lampiran.id}?mode=unduh`}
                  className="font-semibold text-[#0f5f58] hover:underline"
                >
                  Unduh
                </a>
                <label className="flex items-center gap-1.5 text-[11px] text-[#334155]">
                  <input type="checkbox" name="hapus_lampiran" value="1" />
                  Hapus
                </label>
              </div>
            </div>
          )}
        </div>
        <button className="rounded-lg bg-[#115e59] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#0c4a44]">
          Simpan soal &amp; jadwal
        </button>
      </form>
    </section>
  )
}
