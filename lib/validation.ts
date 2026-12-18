import {Entrant, TournamentStructures} from "./@types/obf"

/** Thrown when bracket inputs cannot produce a deterministic, valid bracket. */
export class BracketValidationError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "BracketValidationError"
    }
}

const CANONICAL_LAYOUTS = new Set<string>(Object.values(TournamentStructures))

/**
 * Trim and lowercase a layout string and require it to be a supported structure.
 * "Single Elimination", "DOUBLE ELIMINATION", and "  Round Robin  " all collapse
 * to the same canonical values the generator compares against.
 */
export function normalizeLayout(layout: unknown): TournamentStructures {
    if (typeof layout !== "string") {
        const received = layout === null ? "null" : typeof layout
        throw new BracketValidationError(`Invalid layout: expected a string, received ${received}.`)
    }

    const normalized = layout.trim().toLowerCase()
    if (!CANONICAL_LAYOUTS.has(normalized)) {
        const expected = Object.values(TournamentStructures).join(", ")
        throw new BracketValidationError(
            `Invalid layout "${layout}". Expected one of: ${expected}.`
        )
    }

    return normalized as TournamentStructures
}

export interface SeededEntrant {
    entrant: Entrant
    seed: number
}

/**
 * Validate entrant identity and seeds, then fill any missing seeds.
 *
 * Missing seeds (`undefined` or `null`) receive the lowest unused integers in
 * `1..n`, walking the entrants in input order. Explicit seeds must already be
 * unique integers in that range. The result is always a permutation of `1..n`,
 * so no entrant is dropped or placed twice.
 */
export function assignUniqueSeeds(entrants: Entrant[]): SeededEntrant[] {
    if (!Array.isArray(entrants)) {
        throw new BracketValidationError("Entrants must be an array.")
    }
    if (entrants.length < 2) {
        throw new BracketValidationError(
            `A bracket requires at least 2 entrants; received ${entrants.length}.`
        )
    }

    const count = entrants.length
    const seenIds = new Set<string>()
    const explicitSeeds = new Map<number, string>()
    const missing: Entrant[] = []

    entrants.forEach((entrant, index) => {
        if (!entrant || typeof entrant !== "object") {
            throw new BracketValidationError(`Entrant at index ${index} must be an object.`)
        }

        const id = entrant.entrantID
        if (typeof id !== "string" || id.length === 0) {
            throw new BracketValidationError(
                `Entrant at index ${index} must have a non-empty entrantID.`
            )
        }
        if (seenIds.has(id)) {
            throw new BracketValidationError(
                `Duplicate entrant ID "${id}". Entrant IDs must be unique.`
            )
        }
        seenIds.add(id)

        const seed = entrant.initialSeed as unknown
        if (seed === undefined || seed === null) {
            missing.push(entrant)
            return
        }
        if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 1 || seed > count) {
            throw new BracketValidationError(
                `Entrant "${id}" has invalid seed ${String(seed)}. Seeds must be integers from 1 to ${count}.`
            )
        }
        const existingId = explicitSeeds.get(seed)
        if (existingId !== undefined) {
            throw new BracketValidationError(
                `Duplicate seed ${seed}: entrants "${existingId}" and "${id}" cannot share a seed.`
            )
        }
        explicitSeeds.set(seed, id)
    })

    const assigned = new Map<string, number>()
    for (const [seed, id] of explicitSeeds) assigned.set(id, seed)

    const used = new Set(explicitSeeds.keys())
    let nextSeed = 1
    for (const entrant of missing) {
        while (used.has(nextSeed)) nextSeed++
        assigned.set(entrant.entrantID, nextSeed)
        used.add(nextSeed)
        nextSeed++
    }

    return entrants.map((entrant) => ({
        entrant,
        seed: assigned.get(entrant.entrantID)!,
    }))
}
