import {describe, expect, it} from "vitest"
import BracketEvent from "../lib/classes/BracketEvent"
import {expectUniqueUpperSets, makeEntrants} from "./helpers"

/**
 * Larger fields repeat the same structural checks as the sweeps, but with one
 * assertion per bracket instead of one assertion per set. The sweeps already
 * walk every link up to 300 / 256 / 40 entrants.
 */
function assertScale(layout: "single elimination" | "double elimination" | "round robin", count: number) {
    const entrants = makeEntrants(count)
    const event = new BracketEvent({entrants, layout})
    const expectedSets = layout === "single elimination"
        ? count - 1
        : layout === "double elimination"
            ? count * 2 - 1
            : (count * (count - 1)) / 2

    expect(event.sets, `${layout} n=${count} set count`).toHaveLength(expectedSets)
    expect(new Set(event.sets.map((set) => set.setId)).size, `${layout} n=${count} set ids`).toBe(event.sets.length)
    expectUniqueUpperSets(event)

    const appearances = new Map<string, number>()
    for (const set of event.sets) {
        for (const entrant of [set.leftEntrant, set.rightEntrant]) {
            if (!entrant) continue
            appearances.set(entrant.entrantID, (appearances.get(entrant.entrantID) ?? 0) + 1)
        }
    }

    const expectedAppearances = layout === "round robin" ? count - 1 : 1
    expect(appearances.size, `${layout} n=${count} entrants`).toBe(count)
    for (const entrant of entrants) {
        if (appearances.get(entrant.entrantID) !== expectedAppearances) {
            throw new Error(
                `${layout} n=${count}: ${entrant.entrantID} appears ${appearances.get(entrant.entrantID) ?? 0} times, expected ${expectedAppearances}`,
            )
        }
    }

    if (layout === "double elimination") {
        expect(event.root.parentSet, `${layout} n=${count} grand finals`).toBe(event.extraRoot)
        expect(event.root.loserSet).toBe(event.extraRoot)
    }
}

describe("QA-11 scale", () => {
    it("generates single elimination, double elimination, and round robin at 64, 128, 256, and 512 entrants", () => {
        for (const count of [64, 128, 256, 512]) {
            assertScale("single elimination", count)
            assertScale("double elimination", count)
            assertScale("round robin", count)
        }
    }, 30_000)
})
