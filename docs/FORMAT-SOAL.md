# Format JSON Soal

Soal dimasukkan sebagai **array JSON**. Setiap kali menyimpan, pilih satu
mapel dan satu jenis soal. Panjang array harus sama dengan isi kolom
**Jumlah soal** pada form.

Aplikasi memisahkan soal publik dari kunci jawaban secara otomatis:

- Teks soal, pilihan, item menjodohkan, dan poin disimpan di
  `exams/{examId}/questions`.
- Kunci, jawaban acuan, rubrik, dan pembahasan disimpan di
  `exams/{examId}/keys` dan hanya dapat dibaca examiner.
- Murid tidak pernah menerima kunci sebelum mengumpulkan jawaban.

## Aturan umum

| Aturan | Nilai |
|---|---|
| Maksimal soal per sekali simpan | 40 |
| Maksimal soal per ujian | 120 |
| Poin per soal | bilangan bulat 1–20 |
| Panjang teks soal | maksimal 4.000 karakter |
| Panjang jawaban uraian | maksimal 4.000 karakter |
| Pilihan ganda | 2–10 opsi unik |
| Menjodohkan | 2–10 item kiri dan 2–10 item kanan |
| Format | array `[...]`, bukan objek tunggal |
| Komentar | tidak didukung JSON; jangan menulis `//` |
| Koma akhir | tidak boleh |

Kolom `type` dan `subject` **boleh dihilangkan**. Form sudah menentukan
keduanya. Jika ditulis, nilainya harus sama dengan pilihan pada form.

Poin default:

| Jenis | Poin default |
|---|---|
| Pilihan ganda | 1 |
| Pilihan ganda kompleks | 2 |
| Menjodohkan | 2 |
| Benar / salah | 1 |
| Isian singkat | 2 |
| Uraian | 5 |

Semua tipe boleh digabung dalam satu ujian. Tambahkan satu jenis terlebih
dahulu, lalu ulangi form untuk jenis berikutnya.

---

## 1. Pilihan ganda

Satu jawaban benar. `answer` ditulis sebagai huruf pilihan.

```json
[
  {
    "question": "Hasil dari 12 × 8 adalah ...",
    "options": ["86", "96", "108", "112"],
    "answer": "B",
    "points": 1,
    "explanation": "12 × 8 = 96."
  }
]
```

| Field | Wajib | Keterangan |
|---|---|---|
| `question` | ya | Teks soal. |
| `options` | ya | 2–10 pilihan unik. |
| `answer` | ya | Satu huruf: A, B, C, ... |
| `points` | tidak | Default 1. |
| `explanation` | tidak | Tampil setelah dinilai. |

---

## 2. Pilihan ganda kompleks

Lebih dari satu jawaban benar. `answers` adalah array huruf.

```json
[
  {
    "question": "Manakah bilangan berikut yang termasuk bilangan prima?",
    "options": ["2", "4", "7", "9", "11"],
    "answers": ["A", "C", "E"],
    "points": 3,
    "explanation": "Bilangan prima pada daftar adalah 2, 7, dan 11."
  }
]
```

Skor dapat sebagian:

```text
skor = poin × max(0, (jumlah pilihan benar - jumlah pilihan salah) / jumlah kunci)
```

Jawaban yang sama persis dengan kunci mendapat poin penuh.

---

## 3. Menjodohkan

`left` dan `right` berupa array teks unik. `answers` memetakan setiap item
kiri ke item kanan. Opsi kanan boleh berisi pengecoh, tetapi satu item kanan
hanya boleh dipakai sekali.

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

Skor sebanding dengan jumlah pasangan benar. Urutan `right` tidak harus
sama dengan urutan jawaban; aplikasi menyimpan indeks pasangan.

Kesalahan umum:

- Nama item pada `answers` tidak sama dengan array `left`/`right`.
- Ada item kiri yang belum dipasangkan.
- Satu item kanan dipakai dua kali.

---

## 4. Benar / salah

```json
[
  {
    "question": "Air murni membeku pada suhu 0 °C pada tekanan 1 atmosfer.",
    "answer": true,
    "points": 1,
    "explanation": "Pada tekanan 1 atm, titik beku air adalah 0 °C."
  }
]
```

`answer` harus `true` (Benar) atau `false` (Salah). String `"benar"` dan
`"salah"` juga diterima, tetapi boolean lebih disarankan.

---

## 5. Isian singkat

Siswa menulis jawaban pendek. Jawaban dinilai AI berdasarkan makna, dengan
bantuan `answer` dan variasi pada `accepted`.

```json
[
  {
    "question": "Ibu kota Provinsi Jawa Barat adalah ...",
    "answer": "Bandung",
    "accepted": ["Kota Bandung", "Bandung"],
    "points": 2,
    "explanation": "Ibu kota Jawa Barat adalah Bandung."
  }
]
```

| Field | Wajib | Keterangan |
|---|---|---|
| `answer` | ya | Jawaban acuan utama. |
| `accepted` | tidak | Variasi jawaban yang juga benar. |
| `points` | tidak | Default 2. |

Jangan menulis semua kemungkinan ejaan; AI dapat menerima padanan makna.

---

## 6. Uraian

Siswa menulis jawaban panjang. AI menilai berdasarkan `reference` dan
`rubric`.

```json
[
  {
    "question": "Jelaskan dua cara yang dapat dilakukan siswa untuk menghemat air di sekolah.",
    "reference": "Jawaban yang baik menyebutkan dua cara konkret, misalnya mematikan keran setelah digunakan dan melaporkan keran yang bocor. Jawaban juga dapat menjelaskan alasan tindakan tersebut.",
    "rubric": [
      "Menyebutkan dua cara menghemat air yang relevan (3 poin).",
      "Menjelaskan alasan atau dampak tindakan dengan jelas (2 poin)."
    ],
    "points": 5,
    "explanation": "Penilaian menekankan ketepatan ide, bukan panjang jawaban."
  }
]
```

`rubric` boleh berupa array string atau satu string. `reference` wajib
kecuali rubric diisi. Rubrik sebaiknya menjelaskan bobot, bukan sekadar
"bagus".

---

## Kesalahan yang sering terjadi

| Pesan | Perbaikan |
|---|---|
| `JSON tidak valid` | Periksa koma, tanda kutip, dan kurung siku. Jangan memakai komentar. |
| `Jumlah soal pada form ... tidak sama` | Ubah jumlah soal atau panjang array agar sama. |
| `answer harus berupa satu huruf` | Tulis `"A"`, bukan `0` atau teks pilihan. |
| `answers harus memasangkan seluruh ... item kiri` | Lengkapi semua item kiri pada objek `answers`. |
| `subject ... tidak sama` | Hapus field `subject` dari JSON atau samakan dengan mapel pada form. |
| `Satu ujian maksimal 120 soal` | Buat ujian baru atau hapus soal yang tidak dipakai. |

## Penilaian

- Pilihan ganda, PGK, menjodohkan, dan benar/salah dinilai **otomatis**
  dari kunci. AI tidak dimintai skor untuk tipe ini.
- Isian singkat dan uraian dinilai **DeepSeek** dengan input jawaban siswa,
  jawaban acuan, variasi jawaban, dan rubrik.
- Semua soal mendapat skor dan umpan balik. Pembahasan dan kunci tampil
  setelah ujian dikirim.
- Jika layanan AI gagal dan ujian memiliki soal isian/uraian, penilaian
  tidak disimpan setengah jadi. Jawaban tetap tersimpan dan dapat dikirim
  ulang.
