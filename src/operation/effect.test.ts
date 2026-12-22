/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../chart";
import { EffectStartNode } from "../effect";
import { OperationList } from "./basic";
import { EffectTargetRangeChangeOperation } from "./effect";

describe("EffectTargetRangeChangeOperation", () => {
    it("修改并撤销 targetRange", () => {
        const chart = new Chart();
        const node = new EffectStartNode([0, 0, 1], "chromatic");
        const list = new OperationList(chart);

        list.do(
            new EffectTargetRangeChangeOperation(chart, node, {
                minZIndex: 0,
                maxZIndex: 9,
            }),
        );
        expect(node.targetRange).toEqual({
            minZIndex: 0,
            maxZIndex: 9,
            exclusive: false,
        });

        list.undo();
        expect(node.targetRange).toBeNull();

        list.do(new EffectTargetRangeChangeOperation(chart, node, null));
        expect(node.targetRange).toBeNull();
    });

    it("同值视为无效，非法范围抛错", () => {
        const chart = new Chart();
        const node = new EffectStartNode([0, 0, 1], "chromatic");
        node.targetRange = { minZIndex: 1, maxZIndex: 3, exclusive: true };

        const same = new EffectTargetRangeChangeOperation(chart, node, {
            minZIndex: 1,
            maxZIndex: 3,
            exclusive: true,
        });
        expect(same.ineffective).toBe(true);

        expect(
            () =>
                new EffectTargetRangeChangeOperation(chart, node, {
                    minZIndex: 3,
                    maxZIndex: 3,
                }),
        ).toThrow();
    });

    it("同一节点连续修改时 rewrite 合并", () => {
        const chart = new Chart();
        const node = new EffectStartNode([0, 0, 1], "chromatic");
        const first = new EffectTargetRangeChangeOperation(chart, node, {
            minZIndex: 0,
            maxZIndex: 2,
        });
        const second = new EffectTargetRangeChangeOperation(chart, node, {
            minZIndex: 1,
            maxZIndex: 4,
            exclusive: true,
        });

        expect(first.rewrite(second, chart)).toBe(true);
        expect(node.targetRange).toEqual({
            minZIndex: 1,
            maxZIndex: 4,
            exclusive: true,
        });
    });
});
