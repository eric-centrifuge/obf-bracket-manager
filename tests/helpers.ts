import {expect} from "vitest"
import BracketEvent from "../lib/classes/BracketEvent"
import BracketSet from "../lib/classes/BracketSet"
import {Entrant} from "../lib/@types/obf"

export function makeEntrants(
    count: number,
    seeds?: Array<number | undefined>,
): Entrant[] {
    return Array.from({length: count}, (_, index) => {
        const entrant: Entrant = {
            entrantID: `p${index + 1}`,
            entrantTag: `Player ${index + 1}`,
            personalInformation: [{tag: `Player ${index + 1}`}],
        }
        if (seeds) {
            const seed = seeds[index]
            if (seed !== undefined) entrant.initialSeed = seed
        } else {
            entrant.initialSeed = index + 1
        }
        return entrant
    })
}

export function isPowerOf2(value: number): boolean {
    return value > 0 && (value & (value - 1)) === 0
}

export function nextPowerOf2(value: number): number {
    let power = 1
    while (power < value) power *= 2
    return power
}

export function entrantPlacements(event: BracketEvent): string[] {
    const ids: string[] = []
    for (const set of event.sets) {
        if (set.leftEntrant) ids.push(set.leftEntrant.entrantID)
        if (set.rightEntrant) ids.push(set.rightEntrant.entrantID)
    }
    return ids
}

export function expectEachEntrantOnce(event: BracketEvent, entrants: Entrant[]) {
    const placed = entrantPlacements(event).sort()
    const expected = entrants.map((entrant) => entrant.entrantID).sort()
    expect(placed).toEqual(expected)
}

export function expectNoDuplicateSetIds(event: BracketEvent) {
    const ids = event.sets.map((set) => set.setId)
    expect(new Set(ids).size).toBe(ids.length)
}

/** Regression for getAllUpperBracketSets appending the root a second time. */
export function expectUniqueUpperSets(event: BracketEvent) {
    const upper = event.getAllUpperBracketSets()
    const ids = upper.map((set) => set.setId)
    expect(new Set(upper).size).toBe(upper.length)
    expect(new Set(ids).size).toBe(ids.length)
    expect(upper).toHaveLength(event.sets.filter((set) => set.type === "winners").length)
    expect(upper.filter((set) => set === event.root)).toHaveLength(1)
}

export function expectHighestSeedsReceiveByes(event: BracketEvent, count: number) {
    const inRound1 = new Set<string>()
    for (const set of event.getSetsByRound(1)) {
        if (set.leftEntrant) inRound1.add(set.leftEntrant.entrantID)
        if (set.rightEntrant) inRound1.add(set.rightEntrant.entrantID)
    }

    const byeSeeds = event.entrants
        .filter((entrant) => !inRound1.has(entrant.entrantID))
        .map((entrant) => entrant.initialSeed)
        .sort((left, right) => left - right)
    const byeCount = nextPowerOf2(count) - count
    expect(byeSeeds).toEqual(Array.from({length: byeCount}, (_, index) => index + 1))
}

export function expectReachable(start: BracketSet, sets: BracketSet[]) {
    const seen = new Set<BracketSet>()
    const stack = [start]
    while (stack.length > 0) {
        const set = stack.pop()!
        if (seen.has(set)) continue
        seen.add(set)
        if (set.leftSet) stack.push(set.leftSet)
        if (set.rightSet) stack.push(set.rightSet)
    }
    expect(seen.size).toBe(sets.length)
}

export function expectNoParentCycle(set: BracketSet) {
    const seen = new Set<BracketSet>()
    let current: BracketSet | undefined = set
    while (current) {
        if (seen.has(current)) {
            throw new Error(`Parent cycle including set ${set.setId}`)
        }
        seen.add(current)
        current = current.parentSet
    }
}

export interface SetFingerprint {
    setId: number
    round: number
    type: string
    parent: number | null
    left: number | null
    right: number | null
    loser: number | null
    leftUpper: number | null
    rightUpper: number | null
    leftSeed: number | null
    rightSeed: number | null
}

export function structureFingerprint(event: BracketEvent): SetFingerprint[] {
    return event.sets
        .map((set) => ({
            setId: set.setId,
            round: set.round,
            type: set.type,
            parent: set.parentSet?.setId ?? null,
            left: set.leftSet?.setId ?? null,
            right: set.rightSet?.setId ?? null,
            loser: set.loserSet?.setId ?? null,
            leftUpper: set.leftUpperBracketSet?.setId ?? null,
            rightUpper: set.rightUpperBracketSet?.setId ?? null,
            leftSeed: set.leftEntrant?.initialSeed ?? null,
            rightSeed: set.rightEntrant?.initialSeed ?? null,
        }))
        .sort((left, right) => left.setId - right.setId)
}

export function assertSingleElimination(count: number, layout = "single elimination") {
    const entrants = makeEntrants(count)
    const event = new BracketEvent({entrants, layout})

    expect(event.layout).toBe("single elimination")
    expect(event.sets).toHaveLength(count - 1)
    expectEachEntrantOnce(event, entrants)
    expectHighestSeedsReceiveByes(event, count)
    expectUniqueUpperSets(event)
    expectNoDuplicateSetIds(event)
    expect(event.root.parentSet).toBeUndefined()
    expectReachable(event.root, event.sets)

    for (const set of event.sets) {
        if (set !== event.root) expect(set.parentSet).toBeTruthy()
        if (set.leftSet) expect(set.leftSet.parentSet).toBe(set)
        if (set.rightSet) expect(set.rightSet.parentSet).toBe(set)
    }

    if (isPowerOf2(count)) {
        const seedOneSet = event.sets.find((set) =>
            set.leftEntrant?.initialSeed === 1 || set.rightEntrant?.initialSeed === 1
        )
        expect(seedOneSet).toBeTruthy()
        const opponent = seedOneSet!.leftEntrant?.initialSeed === 1
            ? seedOneSet!.rightEntrant
            : seedOneSet!.leftEntrant
        expect(opponent?.initialSeed).toBe(count)
    }

    return event
}

export function assertDoubleElimination(count: number, layout = "double elimination") {
    const entrants = makeEntrants(count)
    const event = new BracketEvent({entrants, layout})
    const reset = event.extraRoot
    const grandFinals = event.root

    expect(event.layout).toBe("double elimination")
    expect(event.sets).toHaveLength(count * 2 - 1)
    expect(event.sets.filter((set) => set.type === "winners")).toHaveLength(count + 1)
    expect(event.sets.filter((set) => set.type === "losers")).toHaveLength(Math.max(0, count - 2))
    expectEachEntrantOnce(event, entrants)
    expectHighestSeedsReceiveByes(event, count)
    expectUniqueUpperSets(event)
    expectNoDuplicateSetIds(event)
    expect(reset).toBeTruthy()
    expect(grandFinals.parentSet).toBe(reset)
    expect(grandFinals.loserSet).toBe(reset)
    expect(reset!.leftSet).toBe(grandFinals)
    expectReachable(reset!, event.sets)

    for (const set of event.sets) {
        expectNoParentCycle(set)
        if (set.leftEntrant && set.rightEntrant) {
            expect(set.leftEntrant).not.toBe(set.rightEntrant)
        }
        if (set.loserSet) {
            const references = [
                set.loserSet.leftSet,
                set.loserSet.rightSet,
                set.loserSet.leftUpperBracketSet,
                set.loserSet.rightUpperBracketSet,
            ]
            expect(references).toContain(set)
        }
    }

    if (count === 2) {
        const opening = event.sets.find((set) => set.round === 1 && set.type === "winners")
        expect(opening?.parentSet).toBe(grandFinals)
        expect(opening?.loserSet).toBe(grandFinals)
        expect(grandFinals.leftSet).toBe(opening)
        expect(event.sets.filter((set) => set.type === "losers")).toHaveLength(0)
    } else {
        for (const set of event.sets) {
            // Grand Finals links both its winner and loser slots to the reset set.
            // Other winners sets must send the winner and the loser to different sets.
            if (set === reset || set === grandFinals) continue
            if (set.type === "winners" && set.parentSet && set.loserSet) {
                expect(set.parentSet).not.toBe(set.loserSet)
            }
        }
        for (const set of event.sets.filter((set) => set.type === "losers")) {
            const sources = [
                set.leftSet,
                set.rightSet,
                set.leftUpperBracketSet,
                set.rightUpperBracketSet,
            ].filter((source): source is BracketSet => Boolean(source))
            expect(sources).toHaveLength(2)
            expect(new Set(sources.map((source) => source.setId)).size).toBe(2)
        }
    }

    return event
}

export function assertRoundRobin(count: number, layout = "round robin") {
    const entrants = makeEntrants(count)
    const event = new BracketEvent({entrants, layout})
    const expectedRounds = count % 2 === 0 ? count - 1 : count

    expect(event.layout).toBe("round robin")
    expect(event.sets).toHaveLength((count * (count - 1)) / 2)
    expect(event.calculateRounds()).toBe(expectedRounds)
    expectUniqueUpperSets(event)
    expectNoDuplicateSetIds(event)
    expectEachEntrantOncePerPair(event, entrants)
    expectRoundRobinByes(event)

    const perRound = new Map<number, number>()
    for (const set of event.sets) perRound.set(set.round, (perRound.get(set.round) ?? 0) + 1)
    expect(perRound.size).toBe(expectedRounds)
    for (const setsInRound of perRound.values()) {
        expect(setsInRound).toBe(Math.floor(count / 2))
    }

    return event
}

function expectEachEntrantOncePerPair(event: BracketEvent, entrants: Entrant[]) {
    const pairs = new Set<string>()
    for (const set of event.sets) {
        expect(set.leftEntrant).toBeTruthy()
        expect(set.rightEntrant).toBeTruthy()
        expect(set.leftEntrant!.entrantID).not.toBe(set.rightEntrant!.entrantID)
        const key = [set.leftEntrant!.entrantID, set.rightEntrant!.entrantID].sort().join("|")
        expect(pairs.has(key)).toBe(false)
        pairs.add(key)
    }
    expect(pairs.size).toBe((entrants.length * (entrants.length - 1)) / 2)
}

function expectRoundRobinByes(event: BracketEvent) {
    const count = event.entrants.length
    const playing = new Map<number, Set<string>>()
    for (const set of event.sets) {
        const ids = playing.get(set.round) ?? new Set<string>()
        if (set.leftEntrant) ids.add(set.leftEntrant.entrantID)
        if (set.rightEntrant) ids.add(set.rightEntrant.entrantID)
        playing.set(set.round, ids)
    }

    const byeCounts = new Map(event.entrants.map((entrant) => [entrant.entrantID, 0]))
    for (const ids of playing.values()) {
        expect(count - ids.size).toBe(count % 2)
        for (const entrant of event.entrants) {
            if (!ids.has(entrant.entrantID)) {
                byeCounts.set(entrant.entrantID, (byeCounts.get(entrant.entrantID) ?? 0) + 1)
            }
        }
    }

    for (const byeCount of byeCounts.values()) {
        expect(byeCount).toBe(count % 2 === 0 ? 0 : 1)
    }
}

export function expectSameStructure(layout: string, canonical: "single elimination" | "double elimination" | "round robin", count: number) {
    const entrants = makeEntrants(count)
    const expected = structureFingerprint(new BracketEvent({entrants, layout: canonical}))
    const actual = structureFingerprint(new BracketEvent({entrants, layout}))
    expect(actual).toEqual(expected)
}
