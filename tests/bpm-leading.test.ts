import { describe, expect, it } from "bun:test";

import { Chart, SYNTHETIC_LEADING_BPM, type ChartDataRPE, type TimeT } from "../src";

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
