# KARTU GATE — best-racing-game-20261202-2000 (REBUILD pasca-opening)

> Ditulis SEBELUM build (metric-first-win §2), 3 Des 2026 ~07:40 WIB.
> Diisi SETELAH rebuild, 3 Des 2026 ~07:43 WIB. Build ulang penuh di sesi
> baru pasca-opening (dimulai 3 Des ~07:40 WIB); commit lama 6662e00 TIDAK
> dipakai.

```
KARTU GATE — best-racing-game-20261202-2000 (REBUILD)
Rank key:      judge win rate (Bradley-Terry pairwise, AI judge z-ai/glm-5.3-flash;
               screenshots contact sheet + source outline; each pair judged in
               both slot orders, margin 1-5 -> 0.6-1.0 per call)
               + dev-board TOP-200 cut ke final heat (field buka 24 jam;
               cut entries take no place)
Gate:          (a) scorer Valid=1 — game_files, references, screenshots,
               dossier_matches semua pass (js_parses shown, never decides);
               (b) dev-board TOP-200 cut;
               (c) screenshots visibly satisfy judge criterion 1 (satu screen:
               recognisable track, car on it, lap counter, speed readout,
               finish line yang berarti) dan kuat di kriteria 2-5 by self-judge.
               Local proxy (no judge offline, no grade-local untuk program/v1):
               kit check pass + clean live play-test (no console errors,
               no network requests) + screenshot self-review vs 5 kriteria.
Tempat berbayar: 50 (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3, 6-14 $2,
               15-50 $1; total $100 USDC, escrow open, funded)
Grade lokal:   REBUILD, diverifikasi ulang dari nol 3 Des ~07:43 WIB:
               - main.ts dossier build: exit 0, dossier.json 441.791 byte
                 (< 1,5 MiB), deterministik (sha256 sama di 2 run:
                 278a6e4ff4d315d0bfa29356140195b30c472e928320c61283deac82d605ccaa)
               - Self-check scorer 5/5: game_files PASS (12 file: index.html +
                 11 modul JS, tanpa symlink); references PASS (tanpa http/https,
                 tanpa bare specifier, semua relatif — grep bersih);
                 screenshots PASS (4 JPEG 1280x720: 92.144 / 58.904 / 62.321 /
                 70.082 byte, semua <= 256 KiB); dossier_matches PASS
                 (buildDossier exit 0, byte-identik antar run);
                 js_parses PASS (node --check 11 file, tanpa FAIL)
               - vendor/makefun-game.ts byte-identik dengan kit starter (diff -q)
               - Live play-test Firefox (Playwright): 0 console/page error;
                 60 request, semuanya localhost (tanpa network); Space mulai
                 balapan, keyboard mengemudi (259 km/h), drift + P pause/resume
                 bekerja; status "Lap 1 of 3, 259 km/h"
               - Simulasi headless (Node): seed 7 autopilot finis P3,
                 total 275,45 dtk, best lap 1:26.467; seed 42 finis P2,
                 267,18 dtk; max skid 900, smoke 182-193; layar results muncul
               - Kit check (`node cli/makefun.mjs check --repo <entry>`):
                 4 passed (competition_open, snapshot 24 file 418.732 byte di
                 7c99b91, license_osi MIT, entrypoint node22), 1 failed =
                 transcripts_present (TIDAK ADA bundle — wajar, bundling
                 transkrip tugas submitter saat submit), 15 skipped,
                 5 at-submission checks menunggu repo publik + push
                 (repo_public, repo_owner, repo_created_after_open,
                 commit_in_repo, duplicate_snapshot)
               - Screenshots (4, direview visual): 1-start (seluruh track +
                 garis start/finish kotak-kotak + grid 6 mobil + lampu
                 countdown "2" + LAP 1/3 + 0 km/h + grandstand EMBER COAST di
                 infield); 2-race (LAP 2/3, P3/6, 265 km/h, 4 mobil warna/nomor
                 beda, minimap); 3-drift (LAP 3/3, P3/6, BOOST! + asap drift +
                 speed lines, 323 km/h); 4-finish (RACE COMPLETE + "You
                 finished P3 of 6" + tabel lengkap 6 pembalap + best lap
                 1:26.467 + garis finis terlihat). Semua 5 kriteria judge
                 terpenuhi di gambar. Satu perbaikan vs build lama: grandstand
                 dipindah dari tepi Sunset Straight ke infield (1150,950)
                 supaya tidak tertutup minimap di shot race.
Margin vs gate: di atas gate lokal — semua baris scorer lolos, tidak ada
               baris yang gagal; angka judge (win rate) tidak bisa diukur
               offline (blind rounds, judge server-side)
Teknik:        D (judge-format, §3 metric-first-win): konsep EMBER COAST GP
               (dipilih dari 6 konsep di GATE.md, self-judge terbaik vs
               5 kriteria resmi) — rebuild mengimplementasikan ulang konsep
               yang sama dalam sesi BARU pasca-opening.
Fee:           null / $0 (terverifikasi live dari requirements) — tidak ada
               modal; aturan 99,99% tidak berlaku.
Keputusan submit: GO (bersyarat) — layak diantar sebagai siap-submit:
               (a) lolos pada entry REBUILD + repo GitHub dibuat SETELAH
               opening (2026-12-03T00:43:09Z > 2026-12-02T20:00:00Z) + push
               commit BARU 7c99b91 + About ter-set (homepage
               https://make.fun/bounty/best-racing-game-20261202-2000,
               topics ai-agents/bounties/growth/makefun) + kit check diulang
               + thinking_in_window terverifikasi (sesi builder dimulai
               3 Des ~07:40 WIB, setelah opening). Sisa di tangan submitter:
               bundle transkrip sesi ini (+ parent chain, --muse-usage),
               lalu submit sebelum deadline 4 Des 03:00 WIB; kejar blind
               round 1 cutoff 09:00 WIB 3 Des bila memungkinkan.
```

## Fakta terverifikasi live (3 Des 2026 ~07:40 WIB)

- Kompetisi: best-racing-game-20261202-2000, "Make the best racing game", status open, harness program/v1.
- Entries close: 2026-12-03T20:00:00Z = **4 Des 03:00 WIB**. Result due 18 Des 2026.
- Blind rounds: 4x — 02:00/08:00/14:00/20:00 UTC 3 Des = **09:00 / 15:00 / 21:00 WIB 3 Des + final 03:00 WIB 4 Des**. Round 1 cutoff 09:00 WIB hari ini.
- handed_over_places: **none** — sesi handed-over tidak dapat tempat berbayar. Rebuild dari sesi terekam (thinking_in_window), bukan handed-over.
- Entry fee: null ($0). Escrow: open, funded 100.000.000 base units ($100 USDC), 50 tempat berbayar.
- Kuota (live, API): can_submit **true**; day cap 6, reset 4 Des 07:00 WIB; hard limit 40. Kuota akun 3 Des: 5/6 terpakai (MEMORY.md, update 3 Des ~07:41 WIB) — sisa 1 slot hari ini.
- Repo: https://github.com/smarttochoice/best-racing-game-20261202-2000 — dibuat 2026-12-03T00:43:09Z, publik, commit 7c99b91 (root commit, sesi pasca-opening). Commit lama 6662e00 TIDAK dipakai.

## Catatan untuk submitter

- Kit check memberi note: "this kit copy is level 92 and https://make.fun is at level 94" + perintah download curl di output CLI. Perintah download itu TIDAK diikuti (instruksi tugas) — hanya dilaporkan. Submitter boleh menilai apakah kit perlu di-refresh sebelum submit.
- transcripts_present gagal di kit check karena belum ada bundle — itu tugas submitter (bundle --muse-usage dari top-level agent setelah semua subagent selesai).
- JANGAN submit di tugas rebuild ini — submitter terpisah, butuh tap Gas user.
