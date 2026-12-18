import {describe, expect, it} from "vitest"
import {assertDoubleElimination, expectSameStructure, makeEntrants} from "./helpers"
import BracketEvent from "../lib/classes/BracketEvent"

describe("QA-02 double elimination", () => {
    it("links a 2-player opening set to Grand Finals and Grand Finals to the reset", () => {
        const event = assertDoubleElimination(2, "DOUBLE ELIMINATION")
        const opening = event.sets.find((set) => set.round === 1)!
        const grandFinals = event.root
        const reset = event.extraRoot!

        expect(opening.leftEntrant?.initialSeed).toBe(1)
        expect(opening.rightEntrant?.initialSeed).toBe(2)
        expect(opening.parentSet).toBe(grandFinals)
        expect(opening.loserSet).toBe(grandFinals)
        expect(grandFinals.leftSet).toBe(opening)
        expect(grandFinals.parentSet).toBe(reset)
        expect(grandFinals.loserSet).toBe(reset)
        expect(reset.leftSet).toBe(grandFinals)
        expect(grandFinals.leftEntrant).toBeUndefined()
        expect(reset.leftEntrant).toBeUndefined()
    })

    it("links Grand Finals and the reset for non-power-of-2 fields", () => {
        for (const count of [3, 5, 6, 7, 9, 12, 17, 24]) {
            const event = assertDoubleElimination(count)
            expect(event.root.loserSet).toBe(event.extraRoot)
            expect(event.extraRoot?.leftSet).toBe(event.root)
        }
    })

    it("matches winners, losers, Grand Finals, and reset links for every count from 2 to 256", () => {
        for (let count = 2; count <= 256; count++) {
            try {
                assertDoubleElimination(count)
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                throw new Error(`Double elimination n=${count}: ${message}`)
            }
        }
    })

    it("treats mixed-case and padded layout strings as double elimination", () => {
        for (const count of [2, 3, 8, 15, 16, 31, 64, 256]) {
            for (const layout of ["Double Elimination", "DOUBLE ELIMINATION", "\tdouble elimination\n"]) {
                expectSameStructure(layout, "double elimination", count)
            }
        }
    })

    it("does not give the two opening entrants a second generated match", () => {
        const event = new BracketEvent({
            entrants: makeEntrants(8),
            layout: "double elimination",
        })
        const seen = new Map<string, number>()
        for (const set of event.sets) {
            for (const entrant of [set.leftEntrant, set.rightEntrant]) {
                if (!entrant) continue
                seen.set(entrant.entrantID, (seen.get(entrant.entrantID) ?? 0) + 1)
            }
        }
        expect([...seen.values()].every((appearances) => appearances === 1)).toBe(true)
    })
})
