// Logika domain: struktur folder Drive, simpan pengumpulan, rekap & nilai.
// SEMUA data (berkas + nilai) tinggal di Google Drive — tidak ada tabel Supabase.
import {
  pastikanFolder,
  pastikanRekap,
  daftarBerkas,
  unggahBerkas,
  hapusBerkas,
  bacaNilai,
  simpanNilai,
  folderUjianRoot,
  namaFolderUjian,
  tautanFolder,
  type BerkasDrive,
} from "./drive"
import { UJIAN } from "./env"
import { daftarSekolah, type Akun } from "./lms"

export interface UjianAktif {
  nama: string
  deskripsi: string
  tahunAjaran: string
  semester: number
  tutup: string
  folderId: string
  folderUrl: string
  rekapId: string
}

const cacheFolder = new Map<string, string>()

export async function infoUjian(): Promise<UjianAktif> {
  const nama = namaFolderUjian(UJIAN.tahunAjaran, UJIAN.semester)
  let folderId = cacheFolder.get(nama)
  if (!folderId) {
    folderId = await pastikanFolder(folderUjianRoot(), nama)
    cacheFolder.set(nama, folderId)
  }
  const rekapId = await pastikanRekap(folderId)
  return {
    nama: UJIAN.nama,
    deskripsi: UJIAN.deskripsi,
    tahunAjaran: UJIAN.tahunAjaran,
    semester: UJIAN.semester,
    tutup: UJIAN.tutup,
    folderId,
    folderUrl: tautanFolder(folderId),
    rekapId,
  }
}

function keMs(nilai: string | undefined): number | null {
  if (!nilai) return null
  const iso = `/${nilai.trim().replace(/ /g, "T")}`
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? null : ms
}

/**
 * Waktu mundur pengumpulan (UJIAN_TUTUP), atau jam mundur 2 jam bila kosong.
 * Hanya untuk penandaan terlambat — pengumpulan tetap terbuka selama UJIAN_TUTUP kosong.
 */
export function waktuMundur(): { ms: number; pakaiJadwal: boolean } | null {
  const jadwal = keMs(UJIAN.tutup)
  if (jadwal !== null) return { ms: jadwal, pakaiJadwal: true }
  return UJIAN.mundur ? { ms: Date.now() - UJIAN.mundur * 3_600_000, pakaiJadwal: false } : null
}

/** Teks batas waktu yang ditampilkan ke pengguna. */
export function labelBatas(): string {
  const w = waktuMundur()
  if (!w) return "Belum ditentukan"
  return w.pakaiJadwal
    ? UJIAN.tutup
    : `${new Date(w.ms).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`
}

export function terlambat(createdTime: string | undefined): boolean {
  const w = waktuMundur()
  const kumpul = keMs(createdTime)
  return Boolean(w && kumpul !== null && kumpul > w.ms)
}

export async function namaSekolah(sekolahId: string | null): Promise<string> {
  if (!sekolahId) return "Tanpa Sekolah"
  try {
    const semua = await daftarSekolah()
    return semua.find((s) => s.id === sekolahId)?.nama ?? "Sekolah " + sekolahId.slice(0, 8)
  } catch {
    return "Sekolah"
  }
}

/** Folder per sekolah di dalam folder ujian aktif. */
export async function folderSekolah(nama: string): Promise<string> {
  const ujian = await infoUjian()
  return pastikanFolder(ujian.folderId, nama)
}

function namaDasar(akun: Akun): string {
  const bersih = akun.nama.replace(/[\\/:*?"<>|]/g, "").trim()
  return `${akun.nis ?? akun.id.slice(0, 8)} ${bersih}`
}

// Tautan disimpan sebagai berkas kecil di folder sekolah: nama berakhiran
// ".tautan.txt", isi & description = URL. Cukup satu listing folder untuk rekap,
// tanpa mengunduh isi tiap berkas. Berkas & tautan siswa bisa ada bersamaan.
const PENANDA_TAUTAN = ".tautan.txt"
const berkasTautan = (f: BerkasDrive) => f.name.endsWith(PENANDA_TAUTAN)

/** URL yang boleh disimpan/ditampilkan: hanya http/https. */
export function tautanAman(url: string | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url.trim())
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null
  } catch {
    return null
  }
}

export interface PengumpulanSiswa {
  berkas: BerkasDrive[]
  tautan: { url: string; pada: string } | null
}

/** Berkas (versi terbaru dulu) + tautan terbaru milik siswa ini. */
export async function pengumpulanSiswa(
  akun: Akun,
  namaSekolahStr: string
): Promise<PengumpulanSiswa> {
  const folder = await folderSekolah(namaSekolahStr)
  const semua = await daftarBerkas(folder)
  const nis = akun.nis ?? ""
  if (!nis) return { berkas: [], tautan: null }
  const milik = semua.filter((f) => f.name.startsWith(nis + " "))
  const t = milik.find(berkasTautan) // daftarBerkas urut createdTime desc
  const url = tautanAman(t?.description)
  return {
    berkas: milik.filter((f) => !berkasTautan(f)),
    tautan: t && url ? { url, pada: t.createdTime } : null,
  }
}

export interface BarisRekap {
  nis: string
  nama: string
  kelas: string
  berkas: BerkasDrive | null
  tautan: string
  tautanPada: string
  nilai: string
  feedback: string
  oleh: string
  pada: string
}

/** Rekap semua siswa satu sekolah: status kumpul (Drive) + nilai (Sheets). */
export async function rekapSekolah(
  siswa: Akun[],
  namaSekolahStr: string
): Promise<{ baris: BarisRekap[]; folderUrl: string; rekapUrl: string }> {
  const ujian = await infoUjian()
  const folderId = await folderSekolah(namaSekolahStr)
  const [berkas, nilai] = await Promise.all([daftarBerkas(folderId), bacaNilai(ujian.rekapId)])

  const peta = new Map<string, BerkasDrive>()
  const petaTautan = new Map<string, BerkasDrive>()
  for (const b of berkas) {
    const nis = b.name.split(" ")[0]
    const tujuan = berkasTautan(b) ? petaTautan : peta
    const lama = tujuan.get(nis)
    if (!lama || (b.createdTime ?? "") > (lama.createdTime ?? "")) tujuan.set(nis, b)
  }

  const baris: BarisRekap[] = siswa.map((s) => {
    const n = nilai.get(namaSekolahStr + "|" + (s.nis ?? ""))
    const t = petaTautan.get(s.nis ?? "")
    return {
      nis: s.nis ?? "-",
      nama: s.nama,
      kelas: s.kelas ?? "-",
      berkas: peta.get(s.nis ?? "") ?? null,
      tautan: tautanAman(t?.description) ?? "",
      tautanPada: t?.createdTime ?? "",
      nilai: n?.nilai ?? "",
      feedback: n?.feedback ?? "",
      oleh: n?.oleh ?? "",
      pada: n?.pada ?? "",
    }
  })
  return {
    baris,
    folderUrl: tautanFolder(folderId),
    rekapUrl: `https://docs.google.com/spreadsheets/d/${ujian.rekapId}/edit`,
  }
}

export async function simpanPengumpulan(
  akun: Akun,
  namaSekolahStr: string,
  data: { nama: string; mime: string; bytes: ArrayBuffer }
): Promise<BerkasDrive> {
  const folder = await folderSekolah(namaSekolahStr)
  const nis = akun.nis ?? akun.id.slice(0, 8)
  const ekst = data.nama.includes(".") ? data.nama.slice(data.nama.lastIndexOf(".")) : ""

  // versi berkas lama dihapus supaya tidak menumpuk; tautan yang sudah dikirim tetap
  const lama = (await daftarBerkas(folder)).filter(
    (f) => f.name.startsWith(nis + " ") && !berkasTautan(f)
  )
  for (const l of lama) {
    try {
      await hapusBerkas(l.id)
    } catch {
      /* biarkan bila gagal, unggahan baru tetap lanjut */
    }
  }

  return unggahBerkas(folder, `${namaDasar(akun)}${ekst}`, data.bytes, data.mime)
}

/** Simpan tautan karya siswa (mengganti tautan lama, berkas tetap). */
export async function simpanTautan(
  akun: Akun,
  namaSekolahStr: string,
  url: string
): Promise<void> {
  const folder = await folderSekolah(namaSekolahStr)
  const nis = akun.nis ?? akun.id.slice(0, 8)

  const lama = (await daftarBerkas(folder)).filter(
    (f) => f.name.startsWith(nis + " ") && berkasTautan(f)
  )
  for (const l of lama) {
    try {
      await hapusBerkas(l.id)
    } catch {
      /* biarkan bila gagal, tautan baru tetap lanjut */
    }
  }

  const isi = new TextEncoder().encode(url)
  await unggahBerkas(
    folder,
    `${namaDasar(akun)}${PENANDA_TAUTAN}`,
    isi.buffer as ArrayBuffer,
    "text/plain",
    url
  )
}

export async function simpanNilaiSiswa(args: {
  namaSekolahStr: string
  nis: string
  nama: string
  kelas: string
  nilai: string
  feedback: string
  oleh: string
}): Promise<void> {
  const ujian = await infoUjian()
  await simpanNilai(ujian.rekapId, {
    sekolah: args.namaSekolahStr,
    nis: args.nis,
    nama: args.nama,
    kelas: args.kelas,
    nilai: args.nilai,
    feedback: args.feedback,
    oleh: args.oleh,
    pada: new Date().toISOString(),
  })
}
