import { describe, expect, it } from "bun:test";

import {
    EventNodePairChangeOperation,
    EventNodePairTimeChangeOperation,
    EventNodeValueChangeOperation
} from "../src/operation/event";
import { EventEndNode, EventStartNode } from "../src/event";
import { NodeType } from "../src/util";

/**
 * 「背靠背」联动：交界处的 `end` 和下一个 `start` 一起改值和时刻。
 *
 * 操作只收**一个**节点，另一个自己 `getEndStart` 取。这里只测组合结构、
 * 合并规则和首节点的特例 —— 单节点操作的语义在 `event-pair-time.test.ts`。
 */

const TIME = [1, 0, 1] as [number, number, number];

function makeStart(): any {
    return Object.assign(Object.create(EventStartNode.prototype), {
        type: NodeType.start,
        time: [...TIME],
        value: 0,
        parentSeq: { getNodeAt: () => null, updateJump: () => {}, type: 0 }
    });
}

function makeEnd(): any {
    return Object.assign(Object.create(EventEndNode.prototype), {
        type: NodeType.end,
        time: [...TIME],
        value: 0,
        parentSeq: { getNodeAt: () => null, updateJump: () => {}, type: 0 }
    });
}

/** 造一对背靠背节点：`end → start`，`start` 的左边就是这个 `end` */
function makePair(): { end: any; start: any } {
    const head = { type: NodeType.HEAD };
    const end = makeEnd();
    const start = makeStart();

    end.previous = head;
    end.next = start;
    start.previous = end;
    start.next = end;

    return { end, start };
}

describe("EventNodePairChangeOperation", () => {
    it("传一个节点就能带出整对：两个值 + 一条时刻", () => {
        const { start } = makePair();

        const operation = new EventNodePairChangeOperation(
            start,
            2,
            [4, 0, 1]
        );

        expect(operation.length).toBe(3);
        expect(
            operation.subOperations.filter(
                (sub) => sub instanceof EventNodeValueChangeOperation
            ).length
        ).toBe(2);
        // 时间只发一条：它内部会 getEndStart，本来覆盖的就是整对
        expect(
            operation.subOperations.filter(
                (sub) => sub instanceof EventNodePairTimeChangeOperation
            ).length
        ).toBe(1);
    });

    it("首节点没有伙伴：只改自己的值，并且警告一次", () => {
        const node = makeStart();

        node.previous = { type: NodeType.HEAD };
        node.next = { type: NodeType.TAIL };

        const warnings: unknown[] = [];
        const original = console.warn;

        console.warn = (...args: unknown[]) => warnings.push(args);

        try {
            const operation = new EventNodePairChangeOperation(
                node,
                3,
                [2, 0, 1]
            );

            expect(warnings.length).toBe(1);
            expect(operation.length).toBe(1);
            expect(
                operation.subOperations[0] instanceof EventNodeValueChangeOperation
            ).toBe(true);
        } finally {
            console.warn = original;
        }
    });

    it("节点集合不一致时 rewrite 拒绝合并", () => {
        const first = makePair();
        const second = makePair();

        const mine = new EventNodePairChangeOperation(first.start, 2, [4, 0, 1]);
        const same = new EventNodePairChangeOperation(first.start, 3, [5, 0, 1]);
        const other = new EventNodePairChangeOperation(
            second.start,
            2,
            [4, 0, 1]
        );

        expect(mine.rewrite(other as never, {} as never)).toBe(false);
        expect(mine.rewrite(same as never, {} as never)).toBe(true);
    });
});
