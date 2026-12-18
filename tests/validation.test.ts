import {describe, expect, it} from "vitest"
import BracketEvent from "../lib/classes/BracketEvent"
import {Entrant} from "../lib/@types/obf"
import {BracketValidationError} from "../index"
import {expectEachEntrantOnce, makeEntrants, structureFingerprint} from "./helpers"

function build(entrants: Entrant[], layout = "single elimination") {
    return new BracketEvent({entrants, layout})
}

describe("QA-04 input validation", () => {
    it("normalizes layout case and surrounding whitespace on every read", () => {
        const event = build(makeEntrants(5), "  Single Elimination  ")
        expect(event.layout).toBe("single elimination")
        expect(event.canonicalLayout()).toBe("single elimination")
        expect(event.calculateRounds()).toBe(3)

        event.layout = "\nROUND ROBIN\t"
        expect(event.canonicalLayout()).toBe("round robin")
        expect(event.calculateRounds()).toBe(5)
        expect(event.calculateNumberOfSetsByRound({round: 1, numberOfEntrants: 5})).toBe(2)
    })

    it("rejects unknown, blank, and non-string layouts", () => {
        const entrants = makeEntrants(4)
        expect(() => build(entrants, "swiss")).toThrow(BracketValidationError)
        expect(() => build(entrants, "swiss")).toThrow(/Invalid layout "swiss"/)
        expect(() => build(entrants, "single-elim")).toThrow(/Expected one of: single elimination, double elimination, round robin/)
        expect(() => build(entrants, "   ")).toThrow(BracketValidationError)
        expect(() => build(entrants, "single  elimination")).toThrow(BracketValidationError)
        expect(() => new BracketEvent({
            entrants,
            layout: null as unknown as string,
        })).toThrow(/expected a string, received null/)
    })

    it("rejects fewer than 2 entrants", () => {
        expect(() => build([])).toThrow(/at least 2 entrants; received 0/)
        expect(() => build(makeEntrants(1))).toThrow(/at least 2 entrants; received 1/)
        expect(() => new BracketEvent({
            entrants: null as unknown as Entrant[],
            layout: "single elimination",
        })).toThrow(/Entrants must be an array/)
    })

    it("rejects duplicate seeds and duplicate entrant IDs", () => {
        expect(() => build(makeEntrants(4, [1, 1, 3, 4]))).toThrow(
            /Duplicate seed 1: entrants "p1" and "p2"/,
        )
        const sharedId = makeEntrants(3)
        sharedId[2]!.entrantID = sharedId[0]!.entrantID
        expect(() => build(sharedId)).toThrow(/Duplicate entrant ID "p1"/)

        const blank = makeEntrants(2)
        blank[0]!.entrantID = ""
        expect(() => build(blank)).toThrow(/non-empty entrantID/)
    })

    it("rejects seeds outside 1..n so an entrant cannot be silently dropped", () => {
        expect(() => build(makeEntrants(3, [0, 1, 2]))).toThrow(/invalid seed 0/)
        expect(() => build(makeEntrants(3, [1, 2, 4]))).toThrow(/invalid seed 4/)
        expect(() => build(makeEntrants(3, [1, 2, -3]))).toThrow(/invalid seed -3/)
        expect(() => build(makeEntrants(2, [1.5, 2]))).toThrow(/invalid seed 1.5/)
    })

    it("fills missing seeds with the lowest unused integers in input order", () => {
        const entrants = makeEntrants(4, [undefined, 1, 3, undefined])
        const event = build(entrants, "Single Elimination")
        expect(event.entrants.map((entrant) => [entrant.entrantID, entrant.initialSeed])).toEqual([
            ["p1", 2],
            ["p2", 1],
            ["p3", 3],
            ["p4", 4],
        ])
        expectEachEntrantOnce(event, entrants)
        expect(structureFingerprint(event)).toEqual(structureFingerprint(build(makeEntrants(4, [2, 1, 3, 4]))))
    })

    it("assigns 1..n in input order when every seed is omitted", () => {
        const entrants = makeEntrants(5, [undefined, undefined, undefined, undefined, undefined])
        const event = build(entrants)
        expect(event.entrants.map((entrant) => entrant.initialSeed)).toEqual([1, 2, 3, 4, 5])
        expect(structureFingerprint(event)).toEqual(structureFingerprint(build(makeEntrants(5))))
    })

    it("keeps an explicit seed of 1 and gives the earlier blank entrant seed 2", () => {
        const entrants = makeEntrants(2, [undefined, 1])
        const event = build(entrants, "double elimination")
        expect(event.entrants.map((entrant) => entrant.initialSeed)).toEqual([2, 1])
        expectEachEntrantOnce(event, entrants)
    })

    it("treats null seeds as missing and still places every entrant once", () => {
        const entrants = makeEntrants(3, [undefined, 1, undefined])
        ;(entrants[0] as {initialSeed?: number | null}).initialSeed = null
        const event = build(entrants)
        expect(event.entrants.map((entrant) => entrant.initialSeed)).toEqual([2, 1, 3])
        expectEachEntrantOnce(event, entrants)
    })

    it("preserves explicit seeds and places everyone when arbitrary seeds are omitted", () => {
        for (let count = 2; count <= 32; count++) {
            const seeds = Array.from({length: count}, (_, index) => index % 2 === 0 ? undefined : index + 1)
            const entrants = makeEntrants(count, seeds)
            const event = build(entrants, count % 2 === 0 ? "double elimination" : "single elimination")
            expectEachEntrantOnce(event, entrants)
            expect(event.entrants.map((entrant) => entrant.initialSeed).sort((left, right) => left - right))
                .toEqual(Array.from({length: count}, (_, index) => index + 1))
            for (const entrant of event.entrants) {
                const original = entrants.find((candidate) => candidate.entrantID === entrant.entrantID)!
                if (original.initialSeed !== undefined) expect(entrant.initialSeed).toBe(original.initialSeed)
            }
        }
    })
})
