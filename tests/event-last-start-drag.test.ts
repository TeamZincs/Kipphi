import { describe, expect, it } from "bun:test";

import { EventType } from "../src/chartTypes";
import { EventEndNode, EventNode, EventNodeSequence, EventStartNode } from "../src/event";
import { EventNodesBatchTimeChangeOperation } from "../src/operation/event";
import TC from "../src/time";

function build() {
    const seq = new EventNodeSequence<number>(EventType.scaleX, 16);
    const head = new EventStartNode<number>([0, 0, 1], 0);
    head.parentSeq = seq;
    EventNode.connect(seq.head, head);

    const e0 = new EventEndNode<number>([2, 0, 1], 0);
    const s0 = new EventStartNode<number>([2, 0, 1], 0);
    EventNode.connect(head, e0);
    EventNode.connect(e0, s0);

    const e1 = new EventEndNode<number>([4, 0, 1], 1);
    const s1 = new EventStartNode<number>([4, 0, 1], 1);
    EventNode.connect(s0, e1);
    EventNode.connect(e1, s1);
    EventNode.connect(s1, seq.tail);

    seq.listLength = 2;
    seq.initJump();

    return { seq, head, e0, s0, e1, s1 };
}

function nodeTimes(seq: EventNodeSequence<number>) {
    const times: number[] = [];
    let cur: any = seq.head.next;

    while (cur && cur !== seq.tail) {
        times.push(TC.toBeats(cur.time));
        cur = cur.next;
    }

    return times;
}

const chart = { updateAllFloorPositions() {} } as never;

describe("EventNodeSequence.getNodeAt(usePrev) 与末尾起始节点", () => {
    it("落在末尾起始节点之后时，前驱是末尾起始节点自己", () => {
        const { seq } = build();

        expect(TC.toBeats(seq.getNodeAt(5, true).time)).toBe(4);
    });

    it("正好落在末尾起始节点时刻时，usePrev 返回前一个 start", () => {
        const { seq } = build();

        expect(TC.toBeats(seq.getNodeAt(4, true).time)).toBe(2);
    });

    it("把末尾起始节点拖到更晚时刻后链表时序保持递增，并可撤销", () => {
        const { seq, s1 } = build();
        const op = new EventNodesBatchTimeChangeOperation(
            [s1],
            TC.sub([6, 0, 1], [4, 0, 1]),
        );

        op.do(chart);
        expect(nodeTimes(seq)).toEqual([0, 2, 2, 6, 6]);

        op.undo(chart);
        expect(nodeTimes(seq)).toEqual([0, 2, 2, 4, 4]);
    });

    it("把末尾起始节点拖到上一节点之后、原时刻之前也不会倒挂", () => {
        const { seq, s1 } = build();
        const op = new EventNodesBatchTimeChangeOperation(
            [s1],
            TC.sub([3, 0, 1], [4, 0, 1]),
        );

        op.do(chart);
        expect(nodeTimes(seq)).toEqual([0, 2, 2, 3, 3]);
    });
});
