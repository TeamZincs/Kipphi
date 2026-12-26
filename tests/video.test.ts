import { describe, expect, it } from "bun:test";

import {
    BgVideo,
    Chart,
    ExtraJsonCompiler,
    Op,
    VideoScale,
    bgVideoFromPhira,
    type ChartDataKPA2,
    type ChartDataRPE,
} from "../src";

const rpeChart = (): ChartDataRPE => ({
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 170, background: "", illustration: "", charter: "", composer: "",
        id: "0", level: "1", name: "bg video", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE);

/** 30 秒（120BPM ≈ 60 拍） */
const build = (videos: unknown[] = []) =>
    Chart.fromRPEJSON(rpeChart(), 30, { bpm: [], effects: [], videos } as never);

const videoOf = (path: string, beat = 0, extra: Record<string, unknown> = {}) => ({
    path,
    time: [beat, 0, 1] as [number, number, number],
    scale: "cropCenter" as const,
    alpha: 1,
    dim: 0,
    ...extra,
});

describe("BgVideo / 基本语义", () => {
    it("缺省值：cropCenter、无 zIndex / attach、alpha=1、dim=0", () => {
        const video = new BgVideo({ path: "a.mp4", time: [0, 0, 1] });
        expect(video.scale).toBe(VideoScale.cropCenter);
        expect(video.zIndex).toBeNull();
        expect(video.attach).toBeNull();
        expect(video.evalAlpha(10)).toBe(1);
        expect(video.evalDim(10)).toBe(0);
        expect(video.id.length).toBeGreaterThan(0);
    });

    it("alpha/dim 以视频自身的起点为 0", () => {
        const chart = build([videoOf("a.mp4", 4)]);
        const video = chart.videos[0]!;
        expect(video.startBeats).toBeCloseTo(4);
        expect(video.toLocalBeats(4)).toBeCloseTo(0);
        expect(video.toLocalBeats(6)).toBeCloseTo(2);
    });

    it("视频之间互不截断：窗口只看各自的起点", () => {
        const chart = build([videoOf("a.mp4", 0), videoOf("b.mp4", 2)]);
        const [first, second] = BgVideo.sort(chart.videos);
        expect(first!.startedAt(10)).toBe(true);
        expect(second!.startedAt(1)).toBe(false);
        expect(second!.startedAt(10)).toBe(true);
    });

    it("同一时刻允许多个视频", () => {
        const chart = build([videoOf("a.mp4", 4), videoOf("b.mp4", 4)]);
        expect(chart.videos).toHaveLength(2);
        expect(chart.videos.every(video => video.startedAt(4))).toBe(true);
    });

    it("空路径告警并被丢弃", () => {
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
        try {
            const chart = build([videoOf("", 0), videoOf("b.mp4", 2)]);
            expect(chart.videos).toHaveLength(1);
            expect(chart.videos[0]!.path).toBe("b.mp4");
        } finally {
            console.warn = original;
        }
        expect(warnings.some(w => /Video path is empty/i.test(w))).toBe(true);
    });
});

describe("BgVideo / KPA 往返", () => {
    it("id、scale、zIndex、attach 与序列ID都保留", () => {
        const chart = build([
            videoOf("a.mp4", 0, { zIndex: 1.5, attach: { line: 0, positionXFactor: 2, scaleXMode: 1 } }),
            videoOf("b.mp4", 8),
        ]);
        const dumped = chart.dumpKPA();
        expect(dumped.videos).toHaveLength(2);
        expect(dumped.videos![0]!.zIndex).toBe(1.5);
        expect(dumped.videos![0]!.attach!.positionXFactor).toBe(2);
        expect(dumped.videos![0]!.alpha).toBe(`#video.${chart.videos[0]!.id}.alpha`);
        // 旧字段不再写
        expect((dumped as { video?: unknown }).video).toBeUndefined();

        const reloaded = Chart.fromKPAJSON(dumped);
        expect(reloaded.videos).toHaveLength(2);
        expect(reloaded.videos[0]!.id).toBe(chart.videos[0]!.id);
        expect(reloaded.videos[0]!.attach!.scaleXMode).toBe(1);
        expect(reloaded.videos[1]!.scale).toBe(VideoScale.cropCenter);
    });

    it("读入新格式 videos 数组", () => {
        const data = {
            version: 212, $schema: "", duration: 30,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            templateEasings: [], wrapperEasings: [], macroEvaluators: [],
            timeMacros: [], valueMacros: [], noteMacros: [],
            eventNodeSequences: [],
            info: { level: "1", name: "x", charter: "", illustrator: "", composer: "" },
            ui: {}, offset: 0,
            videos: [{ id: "v0", path: "a.mp4", time: [0, 0, 1], zIndex: 2 }],
            effects: [], orphanLines: [], judgeLineGroups: ["Default"],
        };
        const chart = Chart.fromKPAJSON(data as unknown as ChartDataKPA2);
        expect(chart.videos).toHaveLength(1);
        expect(chart.videos[0]!.id).toBe("v0");
        expect(chart.videos[0]!.zIndex).toBe(2);
    });
});

describe("BgVideo / 操作", () => {
    it("添加、撤销、重做", () => {
        const chart = build();
        const ops = new Op.OperationList(chart);
        ops.do(new Op.BgVideoAddOperation(chart, { path: "a.mp4", time: [4, 0, 1] }));
        expect(chart.videos).toHaveLength(1);
        // 新加的视频没有 alpha/dim 序列，所以不该往 sequenceMap 里塞东西
        const id = chart.videos[0]!.id;
        expect(chart.sequenceMap.has(`#video.${id}.alpha`)).toBe(false);
        ops.undo();
        expect(chart.videos).toHaveLength(0);
        ops.redo();
        expect(chart.videos).toHaveLength(1);
    });

    it("插入到指定位置", () => {
        const chart = build([videoOf("a.mp4", 0), videoOf("c.mp4", 8)]);
        const ops = new Op.OperationList(chart);
        ops.do(new Op.BgVideoAddOperation(chart, { path: "b.mp4", time: [4, 0, 1] }, 1));
        expect(chart.videos.map(video => video.path)).toEqual(["a.mp4", "b.mp4", "c.mp4"]);
    });

    it("删除后撤销能回到原位置", () => {
        const chart = build([videoOf("a.mp4", 0), videoOf("b.mp4", 8)]);
        const ops = new Op.OperationList(chart);
        const target = chart.videos[1]!;
        ops.do(new Op.BgVideoRemoveOperation(chart, target));
        expect(chart.videos.map(video => video.path)).toEqual(["a.mp4"]);
        ops.undo();
        expect(chart.videos.map(video => video.path)).toEqual(["a.mp4", "b.mp4"]);
    });

    it("改时间 / 路径 / 缩放 / zIndex / attach", () => {
        const chart = build([videoOf("a.mp4", 0)]);
        const ops = new Op.OperationList(chart);
        const video = chart.videos[0]!;

        ops.do(new Op.BgVideoTimeChangeOperation(chart, video, [8, 0, 1]));
        expect(video.startBeats).toBeCloseTo(8);
        ops.undo();
        expect(video.startBeats).toBeCloseTo(0);

        ops.do(new Op.BgVideoPathChangeOperation(video, "b.mp4"));
        expect(video.path).toBe("b.mp4");
        ops.undo();
        expect(video.path).toBe("a.mp4");

        ops.do(new Op.BgVideoScaleChangeOperation(video, VideoScale.fit));
        expect(video.scale).toBe(VideoScale.fit);
        ops.undo();
        expect(video.scale).toBe(VideoScale.cropCenter);

        ops.do(new Op.BgVideoZIndexChangeOperation(video, 3.5));
        expect(video.zIndex).toBe(3.5);
        ops.undo();
        expect(video.zIndex).toBeNull();

        ops.do(new Op.BgVideoAttachChangeOperation(video, { line: 0, scaleXMode: 2 }));
        expect(video.attach!.scaleXMode).toBe(2);
        ops.undo();
        expect(video.attach).toBeNull();
    });

    it("空路径不能通过操作写入", () => {
        const chart = build([videoOf("a.mp4", 0)]);
        expect(() => new Op.BgVideoAddOperation(chart, { path: "", time: [0, 0, 1] })).toThrow();
        expect(() => new Op.BgVideoPathChangeOperation(chart.videos[0]!, "")).toThrow();
    });
});

describe("BgVideo / 导出", () => {
    it("回写 extra.json 时带 zIndex 与 attach", () => {
        const chart = build([
            videoOf("a.mp4", 0, { zIndex: 1.5, attach: { line: 0, tintFactor: 0 } }),
        ]);
        const videos = new ExtraJsonCompiler(chart).dumpVideos();
        expect(videos).toHaveLength(1);
        expect(videos[0]!.path).toBe("a.mp4");
        expect(videos[0]!.zIndex).toBe(1.5);
        expect(videos[0]!.attach!.tintFactor).toBe(0);
    });

    it("scanAllVideos 拿到所有路径", () => {
        const chart = build([videoOf("a.mp4", 0), videoOf("b.mp4", 8)]);
        expect([...chart.scanAllVideos()].sort()).toEqual(["a.mp4", "b.mp4"]);
    });
});

describe("BgVideo / 边界路径", () => {
    it("clone 保留字段并深拷贝 attach", () => {
        const video = new BgVideo({
            path: "a.mp4",
            time: [4, 0, 1],
            scale: VideoScale.fit,
            zIndex: 2,
            attach: { line: 1, scaleXMode: 2 },
        });
        const copy = video.clone();
        expect(copy.id).toBe(video.id);
        expect(copy.path).toBe("a.mp4");
        expect(copy.time).toEqual([4, 0, 1]);
        expect(copy.time).not.toBe(video.time);
        expect(copy.scale).toBe(VideoScale.fit);
        expect(copy.zIndex).toBe(2);
        expect(copy.attach).toEqual({ line: 1, scaleXMode: 2 });
        expect(copy.attach).not.toBe(video.attach);
    });

    it("fromKPA2JSON 空路径告警并返回 null", () => {
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
        try {
            const ret = BgVideo.fromKPA2JSON({ path: "" } as never, undefined, "videos[0]");
            expect(ret).toBeNull();
        } finally {
            console.warn = original;
        }
        expect(warnings.some(w => /Video path is empty/i.test(w))).toBe(true);
    });

    it("resolveSeq 找不到序列时告警并返回 null", () => {
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
        try {
            const chart = build();
            const seq = BgVideo.resolveSeq("missing", chart, "videos.alpha");
            expect(seq).toBeNull();
        } finally {
            console.warn = original;
        }
        expect(warnings.some(w => /Animation variable sequence/i.test(w))).toBe(true);
        expect(BgVideo.resolveSeq(undefined, undefined, "x")).toBeNull();
    });

    it("bgVideoFromPhira 空路径告警，正常路径转换缩放模式", () => {
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
        try {
            expect(bgVideoFromPhira({ path: "", time: [0, 0, 1], scale: "fit" } as never, { alpha: null, dim: null })).toBeNull();
        } finally {
            console.warn = original;
        }
        expect(warnings.some(w => /Video path is empty/i.test(w))).toBe(true);

        const video = bgVideoFromPhira(
            { path: "p.mp4", time: [2, 0, 1], scale: "inside", zIndex: 3, attach: { line: 0 } } as never,
            { alpha: null, dim: null }
        );
        expect(video).not.toBeNull();
        expect(video!.scale).toBe(VideoScale.inside);
        expect(video!.zIndex).toBe(3);
        expect(video!.attach).toEqual({ line: 0 });
    });

    it("未知 Phira 缩放字符串回落到 cropCenter", () => {
        const video = bgVideoFromPhira(
            { path: "p.mp4", time: [0, 0, 1], scale: "unknown" } as never,
            { alpha: null, dim: null }
        );
        expect(video!.scale).toBe(VideoScale.cropCenter);
    });
});
