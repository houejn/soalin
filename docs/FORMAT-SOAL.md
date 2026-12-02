# Format JSON Soal

Soal dimasukkan sebagai **array JSON** di halaman **Tambah soal**. Pilih jenis
soal, isi jumlah, lalu samakan panjang array.

Tidak ada mapel atau bagian ujian. Setiap soal dapat memiliki **kelompok**
opsional lewat field `group`; isi satu kelompok untuk batch lewat form.

## Aturan umum

| Aturan | Nilai |
|---|---|
| Maksimal soal per simpan | 40 |
| Maksimal soal per ujian | 120 |
| Poin per soal | 1–20 |
| Panjang soal | 4.000 karakter |
| Pilihan ganda | 2–10 opsi |
| Menjodohkan | 2–10 item |
| Format | array `[...]` |
| Komentar / koma akhir | tidak didukung |

LaTeX:

```text
$x^2 + y^2 = r^2$
$$\frac{1}{2} + \frac{1}{3} = \frac{5}{6}$$
```

Teks Arab memakai arah otomatis. Markdown pada catatan mendukung `**tebal**`,
`*miring*`, `~~coret~~`, `` `kode` ``, dan `[tautan](https://…)`.

---

## 1. Pilihan ganda

```json
[
  {
    "question": "Hasil dari $12 \\times 8$ adalah ...",
    "options": ["86", "96", "108", "112"],
    "answer": "B",
    "points": 1,
    "group": "Aritmetika",
    "explanation": "$12 \\times 8 = 96$."
  }
]
```

## 2. Pilihan ganda kompleks

```json
[
  {
    "question": "Manakah bilangan prima?",
    "options": ["2", "4", "7", "9", "11"],
    "answers": ["A", "C", "E"],
    "points": 3,
    "group": "Bilangan"
  }
]
```

## 3. Menjodohkan

```json
[
  {
    "question": "Pasangkan negara dan ibu kota.",
    "left": ["Indonesia", "Jepang", "Prancis"],
    "right": ["Tokyo", "Jakarta", "Paris"],
    "answers": {
      "Indonesia": "Jakarta",
      "Jepang": "Tokyo",
      "Prancis": "Paris"
    },
    "points": 3
  }
]
```

## 4. Benar / salah

```json
[
  {
    "question": "Air murni membeku pada 0 °C.",
    "answer": true,
    "points": 1
  }
]
```

## 5. Isian singkat

```json
[
  {
    "question": "Ibu kota Jawa Barat adalah ...",
    "answer": "Bandung",
    "accepted": ["Kota Bandung"],
    "points": 2
  }
]
```

## 6. Uraian

```json
[
  {
    "question": "Jelaskan dua cara menghemat air.",
    "reference": "Mematikan keran dan melaporkan keran bocor.",
    "rubric": [
      "Menyebutkan dua cara (3 poin).",
      "Menjelaskan alasan (2 poin)."
    ],
    "points": 5,
    "group": "Lingkungan"
  }
]
```

---

## Kesalahan umum

| Pesan | Perbaikan |
|---|---|
| `JSON tidak valid` | Periksa koma, kutip, dan kurung. |
| `Jumlah soal ... tidak sama` | Samakan count dengan panjang array. |
| `answer harus berupa satu huruf` | Tulis `"A"`, bukan `0`. |
| `answers harus memasangkan seluruh ...` | Lengkapi semua item kiri. |
| `Satu ujian maksimal 120 soal` | Pecah soal. |
| `Nested arrays are not supported` | Tabel konten disimpan sebagai string baris, bukan array di dalam array. |

## Penilaian

- Objektif dinilai dari kunci.
- Isian/uraian dinilai AI.
- Kunci dan pembahasan tampil setelah dikirim.
- Kunci disimpan terpisah dan tidak dapat dibaca peserta.
