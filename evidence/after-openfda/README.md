# After Phase 3 — openFDA drug labels (local fallback)

Recorded 2026-11-16 on the `add-openfda-druginfo` branch with the **same inputs** as `evidence/before/`,
Tesseract 5.4.0, Groq (`openai/gpt-oss-120b`) and **an empty openFDA cache** (no openFDA key: free tier).

| File | What it shows |
|---|---|
| `health_response.json` | `GET /api/health` → 200 |
| `text_response.json` | `POST /api/analyze/text` → 200, cold cache |
| `image_response_tesseract.json` | `POST /api/analyze/image` → 200 |
| `pytest_after_openfda.txt` | 53 passed (31 new mocked openFDA tests; no network) |
| `COMPARISON.md` | Every drug's `class` / `plain` / `typical_use`, before vs after, with its `source` |

## Timings (5-drug text prescription, same machine and network)

| Run | Time | Drug info sources |
|---|---|---|
| First version (sequential wait, no overall deadline), cold cache | 14.7 s | 4 openFDA, **warfarin local** (read timed out) |
| Final version (parallel, 8 s deadline per lookup), cold cache | **5.96 s** | 5 openFDA |
| Final version, warm cache (second request) | **1.41 s** | 5 openFDA |
| After `python scripts/warm_openfda_cache.py` (14 s, 26/32 generics found) | 1.32 s / 1.67 s | 5 openFDA |

With a warm cache, almost all of the remaining time is the Groq call (~1.2 s). openFDA download speed varies a lot
between runs; the 8-second deadline caps how long a cold lookup can delay a response.

## Findings
- `raw_text`, `entities` (apart from `info`) and `interactions` are **identical** to `evidence/before/`.
- Each `info` now has a `source`: `openFDA`, `local` or `none`, plus `fda_label` naming the label that was used.
- Text input: all 5 drugs come from openFDA. Image input: 3 from openFDA; Pan-D (`pantoprazole+domperidone`) gets
  `source: none`. Domperidone is not sold in the US, and the original hardcoded data had no combined entry either.
- In the first (slower) run, warfarin's download timed out and the app used the local text instead; the failure was not
  cached, so the next request fetched it from openFDA. That is the fallback working as designed.

## Known limitations
- **Market status isn't checked.** openFDA can return labels for products withdrawn from the US market. For example,
  ranitidine was withdrawn in 2020 but still has labels in openFDA, and the app shows that label text without warning.
- **Label text is official US regulatory language**: accurate but less "plain" than the hand-written text, and sometimes
  specific to one product (e.g. a delayed-release aspirin). The Groq step turns it into plain language.
- **US vs Indian names and products:** 6 of the 32 generics have no suitable US label (e.g. domperidone, norfloxacin)
  and use local text; the alias map covers only the names we know differ (paracetamol, salbutamol, clavulanic acid).
- **Cold cache is slow:** one openFDA request returns about 640 KB (5 full labels). Run the warm-up script before a demo.
- **Deadline vs timeout:** urllib's 5 s timeout is per connect/read; the 8 s deadline is enforced by the app on the whole
  lookup. A lookup that misses the deadline keeps downloading in the background and fills the cache for next time.
