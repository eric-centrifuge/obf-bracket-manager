import {describe, expect, it} from "vitest"
import BracketEvent from "../lib/classes/BracketEvent"
import {assertSingleElimination, expectSameStructure, makeEntrants, structureFingerprint} from "./helpers"

describe("QA-01 single elimination", () => {
    it("builds the README single-elimination bracket with every set linked", () => {
        const event = assertSingleElimination(8, "Single Elimination")
        expect(event.sets.length).toBeGreaterThan(0)
        expect(event.sets.every((set) => set.parentSet || set.leftSet || set.rightSet)).toBe(true)
    })

    it("keeps 2-player and non-power-of-2 brackets fully connected", () => {
        for (const count of [2, 3, 5, 6, 7, 9, 12, 17, 24]) {
            assertSingleElimination(count)
        }
    })

    it("matches a fully linked bracket for every entrant count from 2 to 300", () => {
        for (let count = 2; count <= 300; count++) {
            try {
                assertSingleElimination(count)
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                throw new Error(`Single elimination n=${count}: ${message}`)
            }
        }
    })

    it("treats mixed-case and padded layout strings as single elimination", () => {
        for (const count of [2, 3, 8, 15, 16, 31, 64, 300]) {
            for (const layout of ["Single Elimination", "SINGLE ELIMINATION", "  single elimination  "]) {
                expectSameStructure(layout, "single elimination", count)
            }
        }
    })

    it("places entrants by seed when the input order is shuffled", () => {
        const entrants = makeEntrants(8).reverse()
        const shuffled = structureFingerprint(new BracketEvent({
            entrants,
            layout: "single elimination",
        }))
        const ordered = structureFingerprint(new BracketEvent({
            entrants: makeEntrants(8),
            layout: "single elimination",
        }))
        expect(shuffled).toEqual(ordered)
    })
})
