import {describe, it} from "vitest"
import {assertRoundRobin, expectSameStructure} from "./helpers"

describe("QA-03 round robin", () => {
    it("schedules every pair once for every field from 3 to 40 entrants", () => {
        for (let count = 3; count <= 40; count++) {
            try {
                assertRoundRobin(count)
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                throw new Error(`Round robin n=${count}: ${message}`)
            }
        }
    })

    it("rotates a bye for odd fields and plays everyone each round for even fields", () => {
        assertRoundRobin(3)
        assertRoundRobin(4)
        assertRoundRobin(5)
        assertRoundRobin(6)
    })

    it("treats mixed-case and padded layout strings as round robin", () => {
        for (const count of [3, 4, 5, 7, 8, 40]) {
            for (const layout of ["Round Robin", "ROUND ROBIN", "  round robin  "]) {
                expectSameStructure(layout, "round robin", count)
            }
        }
    })
})
