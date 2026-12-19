import {describe, expect, it} from "vitest"
import BracketEvent from "../lib/classes/BracketEvent"
import {expectUniqueUpperSets, makeEntrants} from "./helpers"

describe("getAllUpperBracketSets uniqueness", () => {
    it("returns each winners set once for single elimination, double elimination, and round robin", () => {
        for (const layout of ["single elimination", "double elimination", "round robin"] as const) {
            const count = layout === "round robin" ? 6 : 8
            const event = new BracketEvent({entrants: makeEntrants(count), layout})
            expectUniqueUpperSets(event)
            const upper = event.getAllUpperBracketSets()
            expect(upper.filter((set) => set === event.upperBracketRoot)).toHaveLength(1)
        }
    })

    it("does not append the root again when a round threshold keeps the final", () => {
        const single = new BracketEvent({
            entrants: makeEntrants(16),
            layout: "Single Elimination",
            roundThreshold: 4,
        })
        expect(single.sets).toHaveLength(15)
        expect(new Set(single.sets).size).toBe(single.sets.length)
        expect(single.sets.filter((set) => set === single.root)).toHaveLength(1)
        expectUniqueUpperSets(single)

        const doubles = new BracketEvent({
            entrants: makeEntrants(8),
            layout: "double elimination",
            roundThreshold: 4,
        })
        expect(new Set(doubles.sets).size).toBe(doubles.sets.length)
        expect(doubles.sets.filter((set) => set === doubles.root)).toHaveLength(1)
        const upper = doubles.getAllUpperBracketSets()
        expect(new Set(upper).size).toBe(upper.length)
        expect(upper.filter((set) => set === doubles.root)).toHaveLength(1)
    })
})
