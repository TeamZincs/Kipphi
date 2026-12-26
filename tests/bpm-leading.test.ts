import { describe, expect, it } from "bun:test";

import {
    BPMEndNode,
    BPMSequence,
    BPMStartNode,
    Chart,
    SYNTHETIC_LEADING_BPM,
    TimeCalculator,
    type BPMSegmentData,
    type ChartDataRPE,
    type TimeT,
} from "../src";

const rpe = (bpmList: { bpm: number; startTime: TimeT }[]): ChartDataRPE => ({
    BPMList: bpmList,
    META: {
        RPEVersion: 170, background: "", illustration: "", charter: "", composer: "",
        id: "0", level: "1", name: "bpm", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE);

describe("BPM 列表必须以 0 拍开始", () => {
    it("第一段在 1 拍时补一段 1e10，0→1 拍几乎不花时间", () => {
        const chart = Chart.fromRPEJSON(rpe([{ bpm: 120, startTime: [1, 0, 1] }]), 10);
        expect(chart.syntheticLeadingBpm).toBe(true);
        expect(chart.timeCalculator.bpmList).toHaveLength(2);
        expect(chart.timeCalculator.bpmList[0]!.bpm).toBe(SYNTHETIC_LEADING_BPM);
        expect(chart.timeCalculator.toSeconds(1)).toBeCloseTo(0, 6);
        // 1 拍之后按 120BPM 正常走
        expect(chart.timeCalculator.toSeconds(5)).toBeCloseTo(2, 6);
    });

    it("导出时把补的那段去掉，再读回来还是一样", () => {
        const chart = Chart.fromRPEJSON(rpe([{ bpm: 120, startTime: [1, 0, 1] }]), 10);
        const dumped = chart.dumpKPA();
        expect(dumped.bpmList).toHaveLength(1);
        expect(dumped.bpmList[0]!.bpm).toBe(120);

        const reloaded = Chart.fromKPAJSON(dumped);
        expect(reloaded.syntheticLeadingBpm).toBe(true);
        expect(reloaded.timeCalculator.toSeconds(5)).toBeCloseTo(2, 6);
    });

    it("负数秒按第一个真正的 BPM 换算，不会用到 1e10", () => {
        const chart = Chart.fromRPEJSON(rpe([{ bpm: 120, startTime: [1, 0, 1] }]), 10);
        // -2 秒 @120BPM = -4 拍；若走 1e10 段会变成 -3.3e8 拍
        expect(chart.timeCalculator.secondsToBeats(-2)).toBeCloseTo(-4, 6);
    });

    it("本来就从 0 拍开始的谱面不受影响", () => {
        const chart = Chart.fromRPEJSON(rpe([{ bpm: 120, startTime: [0, 0, 1] }]), 10);
        expect(chart.syntheticLeadingBpm).toBe(false);
        expect(chart.timeCalculator.bpmList).toHaveLength(1);
        expect(chart.dumpBpmList()).toHaveLength(1);
        expect(chart.timeCalculator.toSeconds(4)).toBeCloseTo(2, 6);
        // 负数秒同样按这个 BPM
        expect(chart.timeCalculator.secondsToBeats(-2)).toBeCloseTo(-4, 6);
    });
});

describe("BPMSequence / TimeCalculator 细节", () => {
    const segments: BPMSegmentData[] = [
        { bpm: 120, startTime: [0, 0, 1] },
        { bpm: 240, startTime: [4, 0, 1] },
        { bpm: 60, startTime: [8, 0, 1] },
    ];

    it("BPMEndNode 的 value 代理到前一个起始节点", () => {
        const seq = new BPMSequence(segments, 12);
        const start = seq.head.next as BPMStartNode;
        const end = start.next as BPMEndNode;
        // 构造器里的 super(endTime, 0) 会在实例上建 own property，删掉后才走到原型上的代理
        delete (end as unknown as { value?: number }).value;
        expect(end.value).toBe(120);
        end.value = 90;
        expect(start.value).toBe(90);
        expect(end.value).toBe(90);
        // 没有 previous 时 setter 直接返回
        const orphan = new BPMEndNode([1, 0, 1]);
        delete (orphan as unknown as { value?: number }).value;
        expect(() => { orphan.value = 100; }).not.toThrow();
    });

    it("dumpPhiraBPM 导出所有片段", () => {
        const seq = new BPMSequence(segments, 12);
        const list = seq.dumpPhiraBPM();
        expect(list).toEqual([
            { bpm: 120, time: [0, 0, 1] },
            { bpm: 240, time: [4, 0, 1] },
            { bpm: 60, time: [8, 0, 1] },
        ]);
    });

    it("secondJump 覆盖中间片段", () => {
        const seq = new BPMSequence(segments, 12);
        // 0-4 拍 120BPM = 2 秒；4-8 拍 240BPM = 1 秒；8-12 拍 60BPM = 4 秒
        const mid = seq.secondJump.getNodeAt(2.5);
        expect(mid).toBeInstanceOf(BPMStartNode);
        expect((mid as BPMStartNode).value).toBe(240);
        // 最后一个起始节点在秒跳转数组里由 tail 占位
        const tail = seq.secondJump.getNodeAt(3.5);
        expect(tail).toBe(seq.tail);
    });

    it("updateJump 同时刷新秒跳转数组", () => {
        const seq = new BPMSequence(segments, 12);
        const first = seq.head.next as BPMStartNode;
        seq.updateJump(seq.head, first);
        expect(seq.secondJump).toBeDefined();
    });

    it("getNodeBySeconds 在 effectiveBeats 为 0 时返回最后一个节点", () => {
        const seq = new BPMSequence([{ bpm: 120, startTime: [0, 0, 1] }], 10);
        expect(seq.effectiveBeats).toBe(0);
        expect(seq.getNodeBySeconds(1)).toBe(seq.tail.previous as BPMStartNode);
    });

    it("TimeCalculator 未设置参数时 initSequence 抛错", () => {
        const tc = new TimeCalculator();
        expect(() => tc.initSequence()).toThrow();
    });
});
