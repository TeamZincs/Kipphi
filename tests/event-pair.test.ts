import { describe, expect, it } from "bun:test";

import {
    EventNodePairChangeOperation,
    EventNodePairTimeChangeOperation,
    EventNodeValueChangeOperation
} from "../src/operation/event";
import { NodeType } from "../src/util";

/**
 * 「背靠背」联动：交界处的 `end` 和下一个 `start` 一起改值和时刻。
 *
 * 这里只测**组合与合并**这两件事 —— 单节点操作的语义在
 * `event-time-op.test.ts` 里。
 */

function fakeNode(type: NodeType, time: [number, number, number]): any {
    return {
        type,
        time,
        value: 0,
        previous: { type: NodeType.HEAD },
        next: null,
        parentSeq: null
    };
}

describe("EventNodePairChangeOperation", () => {
    it("每个节点各带一条改值，时间只有一条（改的就是整对）", () => {
        const end = fakeNode(NodeType.end, [1, 0, 1]);
        const start = fakeNode(NodeType.start, [1, 0, 1]);

        const operation = new EventNodePairChangeOperation(
            [end, start],
            2,
            [4, 0, 1]
        );

        expect(operation.length).toBe(3);
        expect(
            operation.subOperations.filter(
                (sub) => sub instanceof EventNodeValueChangeOperation
            ).length
        ).toBe(2);
        // `EventNodePairTimeChangeOperation` 内部用 getEndStart 一次覆盖两个节点
        expect(
            operation.subOperations.filter(
                (sub) => sub instanceof EventNodePairTimeChangeOperation
            ).length
        ).toBe(1);
    });

    it("子操作全无效时 do() 不会写坏时间（ComplexOperation 会跳过）", () => {
        // previous 是 HEAD → 时间操作自己标记 ineffective
        const end = fakeNode(NodeType.end, [1, 0, 1]);
        const start = fakeNode(NodeType.start, [1, 0, 1]);

        const operation = new EventNodePairChangeOperation(
            [end, start],
            0,
            [4, 0, 1]
        );

        operation.do({} as never);

        expect(end.time).toEqual([1, 0, 1]);
        expect(start.time).toEqual([1, 0, 1]);
    });

    it("节点集合不一致时 rewrite 拒绝合并", () => {
        const end = fakeNode(NodeType.end, [1, 0, 1]);
        const start = fakeNode(NodeType.start, [1, 0, 1]);
        const other = fakeNode(NodeType.start, [2, 0, 1]);

        const mine = new EventNodePairChangeOperation(
            [end, start],
            2,
            [4, 0, 1]
        );
        const same = new EventNodePairChangeOperation(
            [end, start],
            3,
            [5, 0, 1]
        );
        const different = new EventNodePairChangeOperation(
            [end, other],
            2,
            [4, 0, 1]
        );

        expect(mine.rewrite(different as never, {} as never)).toBe(false);
        // 同一对节点：合并成功，第一条的值被更新成最新一帧
        expect(mine.rewrite(same as never, {} as never)).toBe(true);
    });
});
