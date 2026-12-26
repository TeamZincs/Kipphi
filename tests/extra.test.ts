/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    BgVideo,
    Chart,
    EventNodeSequence,
    EventType,
    ExtraJsonCompiler,
    type ChartDataRPE,
    type PhiraAnimVar,
} from "../src";
import { animVarToEventData } from "../src/extra";

const rpeChart = (): ChartDataRPE => ({
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 170, background: "", illustration: "", charter: "", composer: "",
        id: "0", level: "1", name: "extra", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE);

const build = () => Chart.fromRPEJSON(rpeChart(), 30, { bpm: [], effects: [], videos: [] } as never);

describe("animVarToEventData", () => {
    it("常量转为整段保持事件", () => {
        const result = animVarToEventData(2.5, [1, 0, 1], [4, 0, 1]);
        expect(result).toEqual([{
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
            easingLeft: 0,
            easingRight: 1,
            easingType: 1,
            start: 2.5,
            end: 2.5,
            startTime: [1, 0, 1],
            endTime: [4, 0, 1],
            linkgroup: 0,
        }]);
    });

    it("数组原样映射缓动字段并补默认值", () => {
        const events: PhiraAnimVar<number> = [
            { start: 0, end: 1, startTime: [0, 0, 1], endTime: [1, 0, 1], easingType: 2 },
            { start: 1, end: 2, startTime: [1, 0, 1], endTime: [2, 0, 1], easingType: 5, easingLeft: 0.25, easingRight: 0.75 },
        ];
        const result = animVarToEventData(events, [0, 0, 1], [2, 0, 1]);
        expect(result.length).toBe(2);
        expect(result[0]).toEqual({
            bezier: 0,
            bezierPoints: [0, 0, 0, 0],
            easingLeft: 0,
            easingRight: 1,
            easingType: 2,
            start: 0,
            end: 1,
            startTime: [0, 0, 1],
            endTime: [1, 0, 1],
            linkgroup: 0,
        });
        expect(result[1]!.easingLeft).toBe(0.25);
        expect(result[1]!.easingRight).toBe(0.75);
    });
});

describe("ExtraJsonCompiler", () => {
    it("compile 输出 bpm / effects / videos", () => {
        const chart = build();
        const extra = new ExtraJsonCompiler(chart).compile();
        expect(extra.bpm.length).toBeGreaterThan(0);
        expect(extra.effects).toEqual([]);
        expect(extra.videos).toEqual([]);
    });

    it("无 alpha / dim 序列的视频走常量求值，并保留 zIndex / attach", () => {
        const chart = build();
        chart.videos.push(new BgVideo({
            path: "a.mp4",
            time: [4, 0, 1],
            zIndex: 2,
            attach: { line: 0, tintFactor: 0 },
        }));
        chart.videos.push(new BgVideo({
            path: "b.mp4",
            time: [8, 0, 1],
        }));
        const videos = new ExtraJsonCompiler(chart).dumpVideos();
        expect(videos.length).toBe(2);
        expect(videos[0]!.path).toBe("a.mp4");
        expect(videos[0]!.zIndex).toBe(2);
        expect(videos[0]!.attach!.line).toBe(0);
        expect(videos[0]!.alpha).toBe(1);
        expect(videos[0]!.dim).toBe(0);
        expect(videos[1]!.zIndex).toBeUndefined();
        expect(videos[1]!.attach).toBeUndefined();
    });

    it("dumpAnimVar 复用编译器实例", () => {
        const chart = build();
        const compiler = new ExtraJsonCompiler(chart);
        const seq = EventNodeSequence.newSeq(EventType.alpha, 10);
        const result = compiler.dumpAnimVar(seq, 0, 2);
        expect(result).toBeDefined();
        expect((compiler as any).rpeCompiler).not.toBeNull();
    });
});
