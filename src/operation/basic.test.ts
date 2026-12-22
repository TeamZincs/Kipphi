/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import { Chart } from "../index";
import { Operation, OperationList, ScriptOperation } from "./basic";

class SetNameOperation extends Operation {
    updatesEditor = true;
    original: string;
    constructor(private chart: Chart, public name: string) {
        super();
        this.original = chart.name;
    }
    do() {
        this.chart.name = this.name;
    }
    undo() {
        this.chart.name = this.original;
    }
}

class ThrowOperation extends Operation {
    count = 0;
    constructor(public failOn: number) {
        super();
    }
    do() {
        this.count += 1;
        if (this.count === this.failOn) throw new Error("boom");
    }
    undo() {}
}

describe("OperationList", () => {
    it("do / undo / redo 正常执行并维护 modified 标记", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        const events: string[] = [];
        ops.addEventListener("firstmodified", () => events.push("firstmodified"));

        const op = new SetNameOperation(chart, "a");
        ops.do(op);
        expect(chart.name).toBe("a");
        expect(events).toEqual(["firstmodified"]);

        // 撤销时如果 modified 被外部清掉，会重新置位并派事件
        chart.modified = false;
        ops.undo();
        expect(chart.name).toBe("unknown");
        expect(events).toEqual(["firstmodified", "firstmodified"]);

        chart.modified = false;
        ops.redo();
        expect(chart.name).toBe("a");
        expect(events).toEqual(["firstmodified", "firstmodified", "firstmodified"]);
    });

    it("空栈 undo / redo 派发 noundo / noredo", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        const events: string[] = [];
        ops.addEventListener("noundo", () => events.push("noundo"));
        ops.addEventListener("noredo", () => events.push("noredo"));

        ops.undo();
        ops.redo();
        expect(events).toEqual(["noundo", "noredo"]);
    });

    it("beforedo 被 preventDefault 时取消执行", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        ops.addEventListener("beforedo", (event: any) => event.preventDefault());

        ops.do(new SetNameOperation(chart, "blocked"));
        expect(chart.name).toBe("unknown");
        expect(ops.operations).toHaveLength(0);
    });

    it("do / redo 时操作抛错会派发 error 事件", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        const errors: unknown[] = [];
        ops.addEventListener("error", (event: any) => errors.push(event.error));

        ops.do(new ThrowOperation(1));
        expect(errors).toHaveLength(1);
        expect(ops.operations).toHaveLength(0);

        const failOnRedo = new ThrowOperation(2);
        ops.do(failOnRedo);
        expect(ops.operations).toHaveLength(1);
        ops.undo();
        ops.redo();
        expect(errors).toHaveLength(2);
    });

    it("tryDo：构造抛错派发 error，成功则执行", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        const errors: unknown[] = [];
        ops.addEventListener("error", (event: any) => errors.push(event.error));

        ops.tryDo(() => {
            throw new Error("construct failed");
        });
        expect(errors).toHaveLength(1);
        expect(ops.operations).toHaveLength(0);

        ops.tryDo(() => new SetNameOperation(chart, "ok"));
        expect(chart.name).toBe("ok");
        expect(ops.operations).toHaveLength(1);
    });

    it("onOperation 监听器抛错不影响操作本身", () => {
        const chart = new Chart();
        const ops = new OperationList(chart);
        const errorSpy = console.error;
        console.error = () => {};

        try {
            ops.onOperation(SetNameOperation, () => {
                throw new Error("hook failed");
            });
            ops.do(new SetNameOperation(chart, "hooked"));
            expect(chart.name).toBe("hooked");
        } finally {
            console.error = errorSpy;
        }
    });

    it("toString 返回类名", () => {
        const chart = new Chart();
        expect(new SetNameOperation(chart, "x").toString()).toBe("SetNameOperation");
    });
});

describe("ScriptOperation", () => {
    it("整批执行并撤销，物量交给谱面重数", () => {
        const chart = new Chart();
        const script = new ScriptOperation([
            new SetNameOperation(chart, "step1"),
            new SetNameOperation(chart, "step2"),
        ]);

        expect(script.updatesEditor).toBe(true);
        expect(Number.isNaN(script.comboDelta)).toBe(true);

        script.execute(chart);
        expect(chart.name).toBe("step2");

        script.revert(chart);
        expect(chart.name).toBe("unknown");
    });
});
