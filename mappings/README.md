# Anime episode mappings

The source is [AniBridge v3](https://github.com/anibridge/anibridge-mappings/releases/tag/v3).
See [the upstream license](LICENSE-AniBridge) and [its source list](https://github.com/anibridge/anibridge-mappings#data-sources).
This index contains identifiers and episode ranges only.

Run `python mappings/generate.py` from the app repository to regenerate
`anime.sqlite.gz` and `manifest.json`.

When online refresh is enabled, Veda can check:
`https://cdn.jsdelivr.net/gh/vexo-org/Astra-app@main/mappings/manifest.json`
and verify the compressed SHA-256, schema, row count, and SQLite integrity
before replacing its last working offline copy.

The primary key starts with the source database, source ID, and season.
Movies use season `-1`. Season `0` means specials. Prefer TMDB numbering for
series, resolving IMDb show IDs via TMDB where possible. TVDB rows are retained
for explicitly TVDB-numbered clients. Never infer TVDB numbering from a TMDB ID.
Overlapping or missing ranges, specials, and episode ratios require review.

Reading `anime.sqlite.gz` at runtime on mobile requires adding `expo-sqlite`
in a native build. Subsequent mapping data updates do not require an APK, OTA
update, or GitHub release.
