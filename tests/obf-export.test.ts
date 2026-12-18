import {describe, expect, it} from "vitest"
import Ajv from "ajv"
import BracketEvent from "../lib/classes/BracketEvent"
import {SetGameResult, SetStatus} from "../lib/@types/obf"
// Unmodified tournamentSchema.json from eric-centrifuge/openbracketformat.
import schema from "./fixtures/tournamentSchema.json"
import {makeEntrants} from "./helpers"

const OBF_RESULTS = ["win", "lose", "draw", "dq"] as const

const tournamentSchema: typeof schema = structuredClone(schema)
delete (tournamentSchema as {$schema?: string}).$schema

const ajv = new Ajv({allErrors: true, strict: false, validateSchema: false})
const validateTournament = ajv.compile(tournamentSchema)

function tournamentDocument(event: BracketEvent, name: string) {
    return {
        version: "v1.0",
        event: {
            name,
            numberEntrants: event.entrants.length,
            tournamentStructure: event.layout,
        },
        entrants: event.entrants.map((entrant) => ({
            entrantID: entrant.entrantID,
            entrantTag: entrant.entrantTag,
            initialSeed: entrant.initialSeed,
            personalInformation: [{tag: entrant.entrantTag}],
        })),
        sets: JSON.parse(JSON.stringify(event.exportSets())),
    }
}

describe("OBF dq alignment and export/import", () => {
    it("uses the OBF result value dq instead of disqualified", () => {
        expect(SetGameResult.Disqualified).toBe("dq")
        expect(Object.values(SetGameResult)).not.toContain("disqualified")
        expect(tournamentSchema.definitions.SetGameResult.enum).toEqual([...OBF_RESULTS])
        for (const result of OBF_RESULTS) {
            expect(Object.values(SetGameResult)).toContain(result)
        }
    })

    it("exports a dq result that validates against the OBF schema and survives re-import", () => {
        const entrants = makeEntrants(8)
        const event = new BracketEvent({entrants, layout: "Single Elimination"})
        const opening = event.sets.find((set) => set.leftEntrant && set.rightEntrant)!
        opening.entrant1Result = SetGameResult.Disqualified
        opening.entrant2Result = SetGameResult.Win
        opening.status = SetStatus.Completed
        opening.updateScore(true, 0)
        opening.updateScore(false, 1)

        const exported = event.exportSets()
        const exportedOpening = exported.find((set) => set.setID === `${opening.setId}`)!
        expect(exportedOpening.entrant1Result).toBe("dq")
        expect(exportedOpening.entrant2Result).toBe("win")
        expect(exportedOpening.status).toBe("completed")

        const document = tournamentDocument(event, "DQ export")
        const valid = validateTournament(document)
        if (!valid) {
            throw new Error(`OBF schema rejected the export: ${ajv.errorsText(validateTournament.errors)}`)
        }

        const reimported = new BracketEvent({
            entrants,
            layout: "single elimination",
            sets: exported,
        })
        const restored = reimported.sets.find((set) => set.setId === opening.setId)!
        expect(restored.entrant1Result).toBe("dq")
        expect(restored.entrant2Result).toBe("win")
        expect(restored.status).toBe(SetStatus.Completed)
        expect(restored.entrant1Score).toBe(0)
        expect(restored.entrant2Score).toBe(1)
        expect(restored.leftEntrant?.entrantID).toBe(opening.leftEntrant?.entrantID)
        expect(restored.rightEntrant?.entrantID).toBe(opening.rightEntrant?.entrantID)
    })

    it("round-trips single elimination, double elimination, and round robin exports through the schema", () => {
        const cases = [
            {layout: "single elimination", count: 5},
            {layout: "double elimination", count: 4},
            {layout: "round robin", count: 5},
        ] as const

        for (const {layout, count} of cases) {
            const entrants = makeEntrants(count)
            const event = new BracketEvent({entrants, layout})
            const exported = event.exportSets()
            expect(new Set(exported.map((set) => set.setID)).size).toBe(exported.length)

            const document = tournamentDocument(event, layout)
            const valid = validateTournament(document)
            if (!valid) {
                throw new Error(`${layout} export failed OBF schema validation: ${ajv.errorsText(validateTournament.errors)}`)
            }

            const reimported = new BracketEvent({entrants, layout, sets: exported})
            for (const set of exported) {
                const restored = reimported.sets.find((candidate) => `${candidate.setId}` === set.setID)
                expect(restored, `${layout} set ${set.setID}`).toBeTruthy()
                expect(restored!.leftEntrant?.entrantID).toBe(set.entrant1ID)
                expect(restored!.rightEntrant?.entrantID).toBe(set.entrant2ID)
                expect(restored!.status).toBe(set.status)
            }
        }
    })
})
