# Format JSON Soal

Soal dimasukkan sebagai **array JSON** di halaman **Tambah soal**. Pilih satu
bagian/mapel dan satu jenis soal, lalu samakan panjang array dengan field
**Jumlah soal**.

## Struktur ujian

Saat membuat ujian, pilih:

- **Satu mapel** — satu bagian untuk satu mata pelajaran.
- **Beberapa bagian** — setiap bagian hanya berisi satu mapel dan soal sendiri.
  Soal tidak tercampur antar bagian.

Satu bagian tidak boleh mencampur beberapa mapel. Jika ingin Matematika dan
Bahasa Arab dalam satu asesmen, buat dua bagian terpisah.

## Aturan umum

| Aturan | Nilai |
|---|---|
| Maksimal soal per sekali simpan | 40 |
| Maksimal soal per ujian | 120 |
| Poin per soal | bilangan bulat 1–20 |
| Panjang teks soal | maksimal 4.000 karakter |
| Panjang jawaban uraian | maksimal 4.000 karakter |
| Pilihan ganda | 2–10 opsi unik |
| Menjodohkan | 2–10 item kiri dan kanan |
| Format | array `[...]`, bukan objek tunggal |
| Komentar | tidak didukung |
| Koma akhir | tidak boleh |

Kolom `type` dan `subject` opsional; form sudah menentukannya. Jika ditulis,
harus cocok dengan pilihan form.

LaTeX didukung di teks soal, pilihan, jawaban acuan, rubrik, dan pembahasan:

```text
$x^2 + y^2 = r^2$
$$\frac{1}{2} + \frac{1}{3} = \frac{5}{6}$$
```

Teks Arab dan RTL lain ditampilkan dengan arah otomatis; tidak perlu membalik
urutan teks.

Poin default:

| Jenis | Default |
|---|---|
| Pilihan ganda | 1 |
| Pilihan ganda kompleks | 2 |
| Menjodohkan | 2 |
| Benar / salah | 1 |
| Isian singkat | 2 |
| Uraian | 5 |

---

## 1. Pilihan ganda

`answer` berupa satu huruf.

```json
[
  {
    "question": "Hasil dari $12 \\times 8$ adalah ...",
    "options": ["86", "96", "108", "112"],
    "answer": "B",
    "points": 1,
    "explanation": "$12 \\times 8 = 96$."
  }
]
```

| Field | Wajib | Keterangan |
|---|---|---|
| `question` | ya | Teks soal, boleh LaTeX. |
| `options` | ya | 2–10 pilihan unik. |
| `answer` | ya | Satu huruf A, B, C, ... |
| `points` | tidak | Default 1. |
| `explanation` | tidak | Tampil setelah dinilai. |

---

## 2. Pilihan ganda kompleks

`answers` berupa array huruf.

```json
[
  {
    "question": "Manakah yang termasuk bilangan prima?",
    "options": ["2", "4", "7", "9", "11"],
    "answers": ["A", "C", "E"],
    "points": 3,
    "explanation": "Bilangan prima: 2, 7, dan 11."
  }
]
```

Skor parsial:

```text
skor = poin × max(0, (pilihan benar - pilihan salah) / jumlah kunci)
```

---

## 3. Menjodohkan

```json
[
  {
    "question": "Pasangkan negara dengan ibu kotanya.",
    "left": ["Indonesia", "Jepang", "Prancis"],
    "right": ["Tokyo", "Jakarta", "Paris"],
    "answers": {
      "Indonesia": "Jakarta",
      "Jepang": "Tokyo",
      "Prancis": "Paris"
    },
    "points": 3,
    "explanation": "Indonesia–Jakarta, Jepang–Tokyo, Prancis–Paris."
  }
]
```

- `left` dan `right` harus unik.
- Setiap item kiri wajib punya pasangan.
- Satu item kanan hanya boleh dipakai sekali.
- `right` boleh memuat pengecoh.

---

## 4. Benar / salah

```json
[
  {
    "question": "Air murni membeku pada 0 °C pada tekanan 1 atmosfer.",
    "answer": true,
    "points": 1,
    "explanation": "Pada 1 atm, titik beku air adalah 0 °C."
  }
]
```

Boolean `true` = Benar, `false` = Salah. String `"benar"` / `"salah"` juga
diterima.

---

## 5. Isian singkat

```json
[
  {
    "question": "Ibu kota Provinsi Jawa Barat adalah ...",
    "answer": "Bandung",
    "accepted": ["Kota Bandung"],
    "points": 2,
    "explanation": "Ibu kota Jawa Barat adalah Bandung."
  }
]
```

Dinilai AI berdasarkan makna, dengan bantuan `answer` dan `accepted`.

---

## 6. Uraian

```json
[
  {
    "question": "Jelaskan dua cara menghemat air di sekolah.",
    "reference": "Mematikan keran setelah digunakan dan melaporkan keran bocor.",
    "rubric": [
      "Menyebutkan dua cara relevan (3 poin).",
      "Menjelaskan alasan/dampak (2 poin)."
    ],
    "points": 5,
    "explanation": "Penilaian menekankan ketepatan ide, bukan panjang jawaban."
  }
]
```

`rubric` boleh array string atau satu string. `reference` wajib kecuali rubric
diisi.

---

## Kesalahan umum

| Pesan | Perbaikan |
|---|---|
| `JSON tidak valid` | Periksa koma, kutip, dan kurung. |
| `Jumlah soal ... tidak sama` | Samakan count dengan panjang array. |
| `answer harus berupa satu huruf` | Tulis `"A"`, bukan `0`. |
| `answers harus memasangkan seluruh ...` | Lengkapi semua item kiri. |
| `subject ... tidak sama` | Hapus `subject` atau samakan mapel. |
| `Satu ujian maksimal 120 soal` | Buat ujian baru/pecah asesmen. |
| `Nested arrays are not supported` | Jangan masukkan array di dalam array di JSON mentah; form tabel konten sudah menangani ini. |

## Penilaian

- Objektif dinilai dari kunci.
- Isian/uraian dinilai AI.
- Kunci dan pembahasan baru tampil setelah peserta mengumpulkan.
- Kunci disimpan terpisah dan tidak dapat dibaca peserta lewat Firestore.
