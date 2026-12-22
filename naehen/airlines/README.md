# NÄHEN Airlines v1
Persistent multiplayer aviation-management simulation, linked from NÄHEN profile. Classic browser app uses existing Supabase Auth. New private schema only; no changes to existing user profiles or Darts data.

- Each account owns one airline, starts with €10m play money, can buy/lease up to 30 planes. Each aircraft has an immutable generated registration, individual hours, and optional name.
- One active recurring roundtrip per plane, 1–4 cycles per day, with estimated flight time, turnaround, time slots, and occasional simulated delay. Long rotations may take longer than a day. Idle leasing incurs daily costs. Server determines quotes and settlement; pg_cron advances the simulation every five minutes and authenticated state refresh catches up, never double-charges a completed rotation.
- OurAirports public-domain data: large, medium, and small active airports; hard/soft runway limits; known UL-only places (e.g. Erkelenz-Kückhoven operator + DULV). Unknown surfaces/lengths are not silently treated as suitable. Coordinates and runway data are factual; usability constraints are simplified for play, NOT real-world operational advice.
- Market proxy depends on airport sizes, season, distance, route attractiveness, prices and competing shared capacity. Game calculations, costs, passenger demand and ticket predictions are simulated, not real aviation economics.
- Safety/permissions: no direct access to private game tables; only authenticated RPC with explicit ownership checks. Public leaderboard/traffic expose airline labels and operational simulation, not accounts/emails. Airport import is service-role-only. No real money.
- Import uses catalog.py in the existing Pages pipeline, checking count to avoid repeating the full import on every timed deploy. The migration seeds 63 airports so the basics work independently of catalog import. Run `python3 naehen/airlines/catalog.py --import --force` with the server-only existing credentials to refresh later.
- Next scope: inter-player aircraft trade, alliances and codeshare, multiple hubs, service quality, richer disruption management, custom airline logos, weekly objectives, full individual leg history. These are not yet implemented.

Sources: see sources.html; photos are attributed Commons images, fallback is a type icon. Main game is not affiliated with any manufacturer or airport.
Test: install @electric-sql/pglite@0.3.15 then run `PGLITE_PATH=/path/to/node_modules/@electric-sql/pglite node naehen/airlines/test-game.cjs`.
