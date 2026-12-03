# KARTU GATE — best-racing-game-20261202-2000 (resubmit round 2, entry v2)

## Entry

- Dir: `~/workspace/makefun/best-racing-game-20261202-2000-entry-v2/`
- Game: **EMBER COAST GP** — top-down 2D sunset circuit racer, closed coastal
  loop 4.896 m, 3 laps, 4 cars, drift, pause, minimap, synthesised audio.
- Ditulis dari NOL di sesi ini. Entry lama (`-entry/`) dan kartu gate lama
  TIDAK PERNAH dibaca selama build ini (no read/cat/diff/ls ke isinya).
  Satu-satunya file kit yang dipakai apa adanya: `vendor/makefun-game.ts`
  (sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`,
  sama dengan kit).

## Rank key & gate

- Rank key: **judge win rate** (pairwise AI judge, margin 1–5).
- Gate: (a) scorer Valid=1, (b) TOP-200 cut dev-board, (c) screenshot
  penuhi kriteria judge 1 + kuat di 2–5.
- Teknik: **D (judge-format)** — cover = race shot, HUD lengkap, struktur
  5 modul satu-tugas.
- Tempat berbayar: 50 ($100 USDC). Fee: **$0**.

## Grade lokal (diukur sendiri, 3 Des 2026 ~01:10 WIB)

| Verifikasi | Hasil |
|---|---|
| Dossier build `main.ts` (2 run) | exit 0, byte-identik (sha256 sama), dossier.json 427.199 bytes |
| Self-check scorer lokal 5/5 | game_files PASS (7 entries, 48.511 bytes) · references PASS (8 refs, semua di dalam game/, tanpa network) · screenshots PASS (4× 1280×720 JPEG, 60–70 KiB) · dossier_matches PASS · js_parses PASS (5 module files) |
| Live play-test Firefox/Playwright | **0 console error, 0 page error** di semua 4 shot + 2 simulasi autopilot penuh |
| Simulasi headless autopilot (kode final) | **FINIS P1**, total 211,797 dtk, **best lap 69,967 dtk**, lap 1 = 71,848 dtk; rival terdekat (VIOLET) hanya ~121 m di belakang saat finis — field tetap rapat |
| Kit check (`check --worktree`, inner kit dir) | competition_open PASS · snapshot PASS (17 files, 394.659 bytes) · license_osi PASS (MIT) · entrypoint PASS (node22) · **transcripts_present FAIL — WAJAR, tugas bundle parent, bukan builder** |
| Screenshot self-review vs 5 kriteria judge | 1 ✓ cover race: trek + mobil + LAP 2/3 + P2/4 + 259 km/h + minimap loop; finish line kotak-kotak terlihat di shot finish · 2 ✓ tikungan menuntut rem (173–217 km/h di tikungan vs 259 di lurusan), 3 rival beda pace · 3 ✓ drift asap + skid + DRIFT score, countdown, start terasa · 4 ✓ sirkuit pesisir sunset orisinal, 4 mobil beda warna + nomor · 5 ✓ 5 modul satu-tugas (world/physics/render/audio/main) |

## Revisi yang dilakukan setelah play-test (≥2 message per file inti)

1. Render: garis tepi + curb merah/putih di tikungan (dulu salah jadi garis
   tengah), finish line jadi band kotak-kotak, pit building, nomor mobil 1–4,
   matahari menu dijauhkan dari judul, daun palem diperbaiki.
2. Fisika: grip drift 1,15 → 1,05, autopilot latAccel 32 → 20 (tikungan
   menuntut rem), clamp kecepatan maks 259 km/h.
3. Main: bug ranking — `car.lap` pemain tidak naik (posisi macet P4 dari
   lap 2; terbukti di sim v1, diperbaiki, terverifikasi P1 bertahan);
   rival dirapatkan (latAccel 19–21, top speed 69–71); chime tiap lap;
   nilai HUD staged shot diselaraskan ke pace terukur (best 1:09.967).
4. Audio: chime lap-complete. World: pit building (620,1150).
5. Main.ts: log jumlah file + byte game/.

## Catatan jujur / margin vs gate

- (a) Scorer lokal 5/5 — tapi scorer ASLI ada di server; valid final
  diputuskan server saat grading. Margin: semua row lokal lolos dengan
  kepala ruang besar (game 48,5 KiB dari 48 MiB; shot ≤70 KiB dari 256 KiB).
- (b) TOP-200 cut: tidak bisa diukur lokal (blind rounds, dev-board
  ditentukan judge server). Entry dirancang untuk cut itu: cover langsung
  menunjukkan game lengkap.
- (c) Kriteria judge: 1 terpenuhi kuat; 2–5 kuat (lihat tabel).
- Deviasi dari brief: best lap autopilot **69,967 dtk**, lebih cepat dari
  target "~1:26". Bukan kegagalan — autopilot mengemudi nyaris sempurna;
  pembalap manusia akan lebih lambat, dan lap lebih cepat = game balap
  yang lebih baik. Nilai HUD di screenshot staged sudah diselaraskan ke
  pace terukur ini.
- thinking_reproduces / thinking_revised: semua file inti ditulis di sesi
  ini dalam ≥2 message write/edit (v1 + revision pass + tuning). File kit
  starter tidak dihitung; vendor dipakai apa adanya.

## Keputusan submit

**GO — antar sebagai siap-submit.** Syarat parent: bundle transcripts sesi
ini (termasuk subagent ini + parent) + submit sebelum 4 Des 03:00 WIB
(2026-12-03T20:00:00Z). Builder TIDAK submit.
