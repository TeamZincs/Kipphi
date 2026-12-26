/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { JumpArray } from "../src/jumparray";
import { NodeType } from "../src/util";

type MockNode = {
    type: NodeType;
    start: number;
    next: MockNode | null;
    previous: MockNode | null;
};

const makeList = (times: number[]) => {
    const head: MockNode = { type: NodeType.HEAD, start: 0, next: null, previous: null };
    const tail: MockNode = { type: NodeType.TAIL, start: Infinity, next: null, previous: null };
    let prev = head;
    const nodes: MockNode[] = [];
    for (const t of times) {
        const node: MockNode = { type: NodeType.MIDDLE, start: t, next: null, previous: prev };
        prev.next = node;
        prev = node;
        nodes.push(node);
    }
    prev.next = tail;
    tail.previous = prev;
    return { head, tail, nodes };
};

const makeJump = (times: number[], effectiveBeats: number, nextFn?: (node: MockNode, beats: number) => MockNode | false) => {
    const { head, tail, nodes } = makeList(times);
    const jump = new JumpArray<MockNode>(
        head,
        tail,
        times.length,
        effectiveBeats,
        (node) => {
            if (node.type === NodeType.TAIL) return [null, null];
            return [node.type === NodeType.HEAD ? 0 : node.start, node.next!];
        },
        nextFn ?? ((node, beats) => {
            if (node.type === NodeType.TAIL) return false;
            return node.start >= beats ? false : node.next!;
        }),
    );
    return { head, tail, nodes, jump };
};

describe("JumpArray", () => {
    it("getNodeAt：负数、越界、普通与密集区间", () => {
        const { head, tail, nodes, jump } = makeJump([2, 2.1, 5], 16);
        expect(jump.getNodeAt(-1)).toBe(head.next!);
        expect(jump.getNodeAt(16)).toBe(tail);
        expect(jump.getNodeAt(100)).toBe(tail);

        // 落在普通格子里
        expect(jump.getNodeAt(0)).toBe(nodes[0]!);
        // 落在密集格子的 minor 数组里，并沿 nextFn 前进
        expect(jump.getNodeAt(2.15)).toBe(nodes[2]!);
        expect(jump.getNodeAt(3)).toBe(nodes[2]!);
    });

    it("getPreviousOf：普通节点、minor 数组内查找与回退到 header", () => {
        const { head, nodes, jump } = makeJump([2, 2.1, 2.12, 5], 16);
        expect(jump.getPreviousOf(nodes[2]!, 2.13)).toBe(nodes[1]!);
        expect(jump.getPreviousOf(nodes[0]!, 2)).toBe(head);
        expect(jump.getPreviousOf(nodes[1]!, 2.05)).toBe(head);
        expect(jump.getPreviousOf(nodes[3]!, 5)).toBe(head);
    });

    it("nextFn 走到尾部时在循环内退出", () => {
        const { tail, jump } = makeJump([1, 2], 8, (node) => (node.type === NodeType.TAIL ? false : node.next));
        expect(jump.getNodeAt(0)).toBe(tail);
    });

    it("updateEffectiveBeats：缩短数组并更新有效拍数", () => {
        const { jump } = makeJump([2, 5], 16);
        const before = jump.array.length;
        jump.updateEffectiveBeats(4);
        expect(jump.effectiveBeats).toBe(4);
        expect(jump.array.length).toBeLessThan(before);
        jump.updateEffectiveBeats(32);
        expect(jump.effectiveBeats).toBe(32);
    });

    it("updateAverageBeats：数组足够长时跳过", () => {
        const { jump } = makeJump([2, 5], 16);
        (jump.array as any).length = 1024;
        const avg = jump.averageBeats;
        jump.updateAverageBeats();
        expect(jump.averageBeats).toBe(avg);
    });

    it("updateAverageBeats：密集时减半平均拍数并重填", () => {
        const { jump } = makeJump([2, 2.1, 5], 16);
        for (let i = 0; i < jump.array.length; i++) {
            if (!Array.isArray(jump.array[i])) jump.array[i] = [];
        }
        const avg = jump.averageBeats;
        const originalRandom = Math.random;
        Math.random = () => 0;
        try {
            jump.updateAverageBeats();
        } finally {
            Math.random = originalRandom;
        }
        expect(jump.averageBeats).toBe(avg / 2);
    });

    it("尾部刻度未填满且 currentNode 为空时补填尾部", () => {
        const { head, tail, nodes, jump } = makeJump([2, 2.1], 2.2);
        expect(jump.getNodeAt(2.1)).toBe(nodes[1]!);
        expect(jump.getNodeAt(2.19)).toBe(tail);

        // updateEffectiveBeats 只改有效拍数不重填，手动 updateRange 让尾刻度不满
        jump.updateEffectiveBeats(2.2);
        jump.updateRange(head, tail);
        expect(jump.effectiveBeats).toBe(2.2);
    });

    it("尾部刻度未填满且 currentNode 非空时继续向后补填", () => {
        const { head, nodes, jump } = makeJump([2, 2.1, 2.12, 5], 16);
        const minor = jump.array[8] as MockNode[];
        expect(Array.isArray(minor)).toBe(true);
        (minor as any)[15] = undefined;
        jump.updateRange(head, nodes[0]!);
        expect((minor as any)[15]).toBeDefined();
    });
});
