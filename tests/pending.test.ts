import {describe, it} from "vitest"

/**
 * These areas are intentionally outside obf-bracket-manager.
 * The package only generates deterministic OBF bracket objects.
 * Live progression, rollback, DQ advancement, and standings belong in mtch.gg.
 * Multi-stage phases are future work (KAN-15) and are not generated yet.
 */
describe("pending generator features", () => {
    it.skip("QA-05 result reporting and rollback are mtch.gg API behavior, not bracket generation", () => {
        // Pending. Reporting a score, advancing winner and loser slots, and rolling
        // a result back are server functions over Supabase in mtch.gg (KAN-11).
    })

    it.skip("QA-06 DQ and forfeit advancement is mtch.gg API behavior; the generator records the dq enum only", () => {
        // Pending. Opponent advancement, double DQ, and forfeit progression live in mtch.gg.
        // The OBF "dq" value itself is covered by the export tests.
    })

    it.skip("QA-07 conditional Grand Finals reset activation is mtch.gg API behavior", () => {
        // Pending. The reset set is generated and linked here.
        // Playing it only when the losers-bracket finalist wins Grand Finals is match progression.
    })

    it.skip("QA-08 live standings and tied final placements are mtch.gg API behavior", () => {
        // Pending. KAN-12 owns standings. Generated placement metadata is not corrected in this change.
    })

    it.skip("QA-09 multi-stage phases (pools into a top cut) are not implemented", () => {
        // Pending. KAN-15. This package does not yet build phase order, pools, or advancement rules.
    })

    it.skip("QA-10 full OBF next-set semantics (separate loser path, phaseID, and best-of setFormat) are not implemented", () => {
        // Pending. Export validates against the schema and round-trips entrants, scores, and results.
        // B7 remains: both next-set IDs currently follow the winner, phaseID is empty, and setFormat stores the layout.
    })

    it.skip("QA-11 pooled round robin for large fields is not implemented", () => {
        // Pending. A single round-robin pool is generated and covered by the scale tests.
        // Splitting large fields into pools depends on multi-stage phases (KAN-15).
    })
})
