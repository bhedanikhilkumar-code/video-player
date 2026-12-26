# The offline guard family

Every offline case pays a fixed cost that has nothing to do with what it measures:

- an https origin of its own (openssl key and cert, then a real server), and its own browser;
- a full app boot that waits for `window.__vpMainOk325`, registers the worker, waits for a controller and settles;
- an offline re-open that is `goto` with a 20 s timeout plus a fixed 2.5 s wait, because a closed server answers
  nothing rather than refusing.

Measured on round 13169's file (2026-12-24, tip 78058bee3): 85.0 s for three cases, nine app boots, split
38.9 / 22.3 / 23.4 s. It declares no budget of its own, so it was held to the 60 s default and killed in every
sample that included it.

Two consequences worth carrying:

1. A guard in this family declares its own `GUARD-BUDGET`, measured rather than guessed, or it will be killed by a
   default that was never about it.
2. When a bundle rename lands, every offline guard pays the whole cost again on the new tree, so a rename round and
   an offline-guard round in the same hour is two full samples, not one.
