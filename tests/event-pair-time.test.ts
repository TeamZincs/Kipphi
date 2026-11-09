import { describe, expect, it } from "bun:test";

import { ComplexOperation } from "../src/operation/basic";
import { EventNodePairTimeChangeOperation } from "../src/operation/event";
import { EventNode } from "../src/event";
import { NodeType } from "../src/util";

/**
 * 「无效的时间操作」不能把 `undefined` 写进 `node.time`。
 *
 * 构造时有三条早退路径（首节点 / 目标时刻非法 / 该位置已有节点），早退时
 * `startNode` / `value` 都没赋值。约定是：**调用方必须检查 `ineffective`**
 * —— 单发时由 `OperationList.do` 检查，包进复合操作时由
 * `ComplexOperation.do` 跳过。
 *
 * 画布那边的背靠背拖动就是"包进复合操作"的场景：只要复合操作走基类，
 * 这条数据就不会被写坏。
 */

function fakeStart(): any {
    return {
        type: NodeType.start,
        time: [1, 0, 1],
        value: 0,
        previous: { type: NodeType.HEAD },
        next: null,
        parentSeq: null
    };
}

describe("无效的 EventNodePairTimeChangeOperation", () => {
    it("构造后带 ineffective 标记，且没有可用的 startNode / value", () => {
        const operation = new EventNodePairTimeChangeOperation(
            fakeStart(),
            [0, 0, 1]
        );

        expect(operation.ineffective).toBe(true);
        expect(operation.startNode).toBeUndefined();
        expect(operation.value).toBeUndefined();
    });

    it("包进 ComplexOperation 后会被跳过，time 不受影响", () => {
        const node = fakeStart();
        const operation = new ComplexOperation(
            new EventNodePairTimeChangeOperation(node, [0, 0, 1])
        );

        operation.do({} as never);
        operation.undo({} as never);

        expect(node.time).toEqual([1, 0, 1]);
    });
});

describe("EventNode.fromEvent 反序列化兜底", () => {
    const chart = {
        templateEasingLib: { easings: new Map() }
    } as never;

    const base = {
        start: 0,
        end: 0,
        evaluator: { type: 0, easing: { type: 0, identifier: 1 } }
    };

    it("缺 endTime 时用 startTime 补", () => {
        const [start, end] = EventNode.fromEvent(
            { ...base, startTime: [3, 0, 1] } as never,
            chart
        );

        expect(start.time).toEqual([3, 0, 1]);
        expect(end.time).toEqual([3, 0, 1]);
    });

    it("缺 startTime 时用 endTime 补", () => {
        const [start, end] = EventNode.fromEvent(
            { ...base, endTime: [5, 0, 1] } as never,
            chart
        );

        expect(start.time).toEqual([5, 0, 1]);
        expect(end.time).toEqual([5, 0, 1]);
    });

    it("两头都缺时退到 0", () => {
        const [start] = EventNode.fromEvent({ ...base } as never, chart);

        expect(start.time).toEqual([0, 0, 1]);
    });
});
