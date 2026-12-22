/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart, EventNodeSequence, EventType, VideoScale } from "../index";
import { BgVideo } from "../video";
import { OperationList } from "./basic";
import {
    BgVideoAddOperation,
    BgVideoAttachChangeOperation,
    BgVideoEditOperation,
    BgVideoPathChangeOperation,
    BgVideoRemoveOperation,
    BgVideoScaleChangeOperation,
    BgVideoTimeChangeOperation,
    BgVideoVarChangeOperation,
    BgVideoZIndexChangeOperation,
} from "./video";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "", illustration: "", charter: "", composer: "",
        id: "", level: "", name: "video ops", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as any;

const setup = () => {
    const chart = Chart.fromRPEJSON(rpeChart, 30);
    const ops = new OperationList(chart);
    return { chart, ops };
};

describe("背景视频操作 / 增删", () => {
    it("BgVideoAddOperation：空路径抛错，默认追加到末尾", () => {
        const { chart, ops } = setup();

        expect(() => new BgVideoAddOperation(chart, { path: "", time: [0, 0, 1] })).toThrow();

        ops.do(new BgVideoAddOperation(chart, { path: "a.mp4", time: [0, 0, 1] }));
        expect(chart.videos).toHaveLength(1);
        expect(chart.videos[0]!.path).toBe("a.mp4");

        // 撤销后重新 do：复用同一个 BgVideo 实例
        ops.undo();
        expect(chart.videos).toHaveLength(0);
        ops.redo();
        expect(chart.videos).toHaveLength(1);
    });

    it("BgVideoAddOperation：指定下标插入，越界时追加", () => {
        const { chart, ops } = setup();

        ops.do(new BgVideoAddOperation(chart, { path: "first.mp4", time: [0, 0, 1] }));
        ops.do(new BgVideoAddOperation(chart, { path: "second.mp4", time: [1, 0, 1] }, 0));
        expect(chart.videos.map(v => v.path)).toEqual(["second.mp4", "first.mp4"]);

        ops.do(new BgVideoAddOperation(chart, { path: "third.mp4", time: [2, 0, 1] }, 99));
        expect(chart.videos.map(v => v.path)).toEqual(["second.mp4", "first.mp4", "third.mp4"]);
    });

    it("BgVideoRemoveOperation：删除并撤销；不在谱面中的视频撤销无操作", () => {
        const { chart, ops } = setup();

        ops.do(new BgVideoAddOperation(chart, { path: "a.mp4", time: [0, 0, 1] }));
        const video = chart.videos[0]!;

        ops.do(new BgVideoRemoveOperation(chart, video));
        expect(chart.videos).toHaveLength(0);
        ops.undo();
        expect(chart.videos[0]).toBe(video);

        const orphan = new BgVideo({ path: "orphan.mp4", time: [0, 0, 1] });
        const removeOrphan = new BgVideoRemoveOperation(chart, orphan);
        removeOrphan.execute(chart);
        expect(removeOrphan.removedIndex).toBe(-1);
        removeOrphan.revert(chart);
        expect(chart.videos).toHaveLength(1);
    });
});

describe("背景视频操作 / 属性", () => {
    it("BgVideoTimeChangeOperation：改时间并撤销，同值无效", () => {
        const { chart, ops } = setup();
        ops.do(new BgVideoAddOperation(chart, { path: "a.mp4", time: [0, 0, 1] }));
        const video = chart.videos[0]!;

        expect(new BgVideoTimeChangeOperation(chart, video, [0, 0, 1]).ineffective).toBe(true);

        ops.do(new BgVideoTimeChangeOperation(chart, video, [2, 0, 1]));
        expect(video.time).toEqual([2, 0, 1]);
        ops.undo();
        expect(video.time).toEqual([0, 0, 1]);
    });

    it("BgVideoPathChangeOperation：空路径抛错，改路径并撤销", () => {
        const video = new BgVideo({ path: "a.mp4", time: [0, 0, 1] });

        expect(() => new BgVideoPathChangeOperation(video, "")).toThrow();
        expect(new BgVideoPathChangeOperation(video, "a.mp4").ineffective).toBe(true);

        const op = new BgVideoPathChangeOperation(video, "b.mp4");
        op.do();
        expect(video.path).toBe("b.mp4");
        op.undo();
        expect(video.path).toBe("a.mp4");
    });

    it("BgVideoScaleChangeOperation：改缩放并撤销，同值无效", () => {
        const video = new BgVideo({ path: "a.mp4", time: [0, 0, 1], scale: VideoScale.inside });
        expect(new BgVideoScaleChangeOperation(video, VideoScale.inside).ineffective).toBe(true);

        const op = new BgVideoScaleChangeOperation(video, VideoScale.fit);
        op.do();
        expect(video.scale).toBe(VideoScale.fit);
        op.undo();
        expect(video.scale).toBe(VideoScale.inside);
    });

    it("BgVideoZIndexChangeOperation：改 Z 轴并撤销，同值无效", () => {
        const video = new BgVideo({ path: "a.mp4", time: [0, 0, 1], zIndex: null });
        expect(new BgVideoZIndexChangeOperation(video, null).ineffective).toBe(true);

        const op = new BgVideoZIndexChangeOperation(video, 3);
        op.do();
        expect(video.zIndex).toBe(3);
        op.undo();
        expect(video.zIndex).toBeNull();
    });

    it("BgVideoAttachChangeOperation：改附加参数并撤销，同值无效", () => {
        const video = new BgVideo({ path: "a.mp4", time: [0, 0, 1], attach: null });
        const attach = { line: 1, x: 0.5, y: 0.5 };

        expect(new BgVideoAttachChangeOperation(video, null).ineffective).toBe(true);

        const op = new BgVideoAttachChangeOperation(video, attach);
        op.do();
        expect(video.attach).toEqual(attach);
        op.undo();
        expect(video.attach).toBeNull();
    });

    it("BgVideoVarChangeOperation：替换 alpha 序列并撤销，同序列无效", () => {
        const { chart, ops } = setup();
        const seqA = EventNodeSequence.newSeq(EventType.alpha, 10);
        const seqB = EventNodeSequence.newSeq(EventType.alpha, 10);

        ops.do(new BgVideoAddOperation(chart, { path: "a.mp4", time: [0, 0, 1], alpha: seqA }));
        const video = chart.videos[0]!;

        expect(new BgVideoVarChangeOperation(chart, video, "alpha", seqA).ineffective).toBe(true);

        ops.do(new BgVideoVarChangeOperation(chart, video, "alpha", seqB));
        expect(video.alpha).toBe(seqB);
        ops.undo();
        expect(video.alpha).toBe(seqA);

        // 换成 null 再撤销
        const clear = new BgVideoVarChangeOperation(chart, video, "dim", null);
        clear.execute(chart);
        expect(video.dim).toBeNull();
        clear.revert(chart);
        expect(video.dim).toBeNull();
    });
});

describe("BgVideoEditOperation", () => {
    it("只对发生变化的字段生成子操作，整批可撤销", () => {
        const { chart, ops } = setup();
        ops.do(new BgVideoAddOperation(chart, {
            path: "a.mp4",
            time: [0, 0, 1],
            scale: VideoScale.cropCenter,
            zIndex: null,
        }));
        const video = chart.videos[0]!;

        const noop = new BgVideoEditOperation(chart, video, {
            path: "a.mp4",
            time: [0, 0, 1],
            scale: VideoScale.cropCenter,
            zIndex: null,
        });
        expect(noop.ineffective).toBe(true);

        ops.do(new BgVideoEditOperation(chart, video, {
            path: "b.mp4",
            time: [4, 0, 1],
            scale: VideoScale.fit,
            zIndex: 2,
        }));
        expect(video.path).toBe("b.mp4");
        expect(video.time).toEqual([4, 0, 1]);
        expect(video.scale).toBe(VideoScale.fit);
        expect(video.zIndex).toBe(2);

        ops.undo();
        expect(video.path).toBe("a.mp4");
        expect(video.time).toEqual([0, 0, 1]);
        expect(video.scale).toBe(VideoScale.cropCenter);
        expect(video.zIndex).toBeNull();
    });

    it("空补丁无效", () => {
        const { chart, ops } = setup();
        ops.do(new BgVideoAddOperation(chart, { path: "a.mp4", time: [0, 0, 1] }));
        const video = chart.videos[0]!;

        expect(new BgVideoEditOperation(chart, video, {}).ineffective).toBe(true);
    });
});
