import { Chart, JudgeLineGroup, BasicEventName, UIName } from "../chart";
import { EventType, ExtendedEventTypeName, RGB } from "../chartTypes";
import { EventNodeSequence } from "../event";
import { JudgeLine, ExtendedLayer } from "../judgeline";
import { ComplexOperation, LazyOperation, Operation } from "./basic";
import { EventNodeSequenceRenameOperation } from "./event";



// 有点怪异，感觉破坏了纯净性。不管了（
enum JudgeLinesEditorLayoutType {
    ordered = 0b001,
    tree    = 0b010,
    grouped = 0b100
}


/**
 * 修改判定线的父判定线（或脱离父线）。
 *
 * 传入 `null` 表示脱离，此时判定线会进入 `chart.orphanLines`。
 * 若目标父线是本线的后代，会形成环，构造时判定为 `ineffective` 静默失效，
 * 调用方应当先用 {@linkcode JudgeLine.checkinterdependency} 自行判断并抛错。
 *
 * @example
 * ```ts
 * // 挂到另一条线下；传 null 表示脱离
 * operations.do(new JudgeLineInheritanceChangeOperation(chart, line, father));
 * operations.do(new JudgeLineInheritanceChangeOperation(chart, line, null));
 * ```
 */
export class JudgeLineInheritanceChangeOperation extends Operation {
    originalValue: JudgeLine | null;
    updatesEditor = true;
    static REFLOWS = JudgeLinesEditorLayoutType.tree;
    reflows = JudgeLineInheritanceChangeOperation.REFLOWS;
    constructor(public chart: Chart, public judgeLine: JudgeLine, public value: JudgeLine | null) {
        super();
        this.originalValue = judgeLine.father;
        if (this.originalValue === this.value) {
            this.ineffective = true;
        }
        // 这里只会让它静默失败，外面调用的时候能够在判断一次并抛错误才是最好的
        if (JudgeLine.checkinterdependency(judgeLine, value)) {
            this.ineffective = true;
        }
    }
    do() {
        const line = this.judgeLine;
        line.father = this.value;
        if (this.originalValue) {
            this.originalValue.children.delete(line);
        } else {
            const index = this.chart.orphanLines.indexOf(line);
            if (index >= 0) // Impossible to be false, theoretically
                this.chart.orphanLines.splice(index, 1)
        }
        if (this.value) {
            this.value.children.add(line);
        } else {
            this.chart.orphanLines.push(line);
        }
    }
    undo() {
        const line = this.judgeLine;
        line.father = this.originalValue;
        if (this.originalValue) {
            this.originalValue.children.add(line);
        } else {
            this.chart.orphanLines.push(line);
        }
        if (this.value) {
            this.value.children.delete(line);
        } else {
            const index = this.chart.orphanLines.indexOf(line);
            if (index >= 0) // Impossible to be false, theoretically
                this.chart.orphanLines.splice(index, 1)
        }
    }
}

/**
 * 修改判定线名称。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineRenameOperation(line, "新名字"));
 * ```
 */
export class JudgeLineRenameOperation extends Operation { 
    updatesEditor = true;
    originalValue: string;
    constructor(public judgeLine: JudgeLine, public value: string) {
        super();
        this.originalValue = judgeLine.name;
    }
    do() {
        this.judgeLine.name = this.value;
    }
    undo() {
        this.judgeLine.name = this.originalValue;
    }
}

export type JudgeLinePropName = "name" | "rotatesWithFather" | "anchor" | "texture" | "cover" | "zOrder" | "zIndex";

/**
 * 修改判定线的单个标量属性。
 *
 * 只处理 {@linkcode JudgeLinePropName} 里的字段，事件序列请用
 * {@linkcode JudgeLineENSChangeOperation}，扩展层请用
 * {@linkcode JudgeLineExtendENSChangeOperation}。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLinePropChangeOperation(line, "texture", "line.png"));
 * operations.do(new JudgeLinePropChangeOperation(line, "rotatesWithFather", true));
 * ```
 */
export class JudgeLinePropChangeOperation<T extends JudgeLinePropName> extends Operation {
    updatesEditor = true;
    originalValue: JudgeLine[T];
    constructor(public judgeLine: JudgeLine, public field: T, public value: JudgeLine[T]) {
        super();
        this.originalValue = judgeLine[field];
    }
    do() {
        this.judgeLine[this.field] = this.value;
    }
    undo() {
        this.judgeLine[this.field] = this.originalValue;
    }
}

/**
 * 把判定线移动到另一个判定线组。
 *
 * 会同时处理旧组与新组的增删，撤销时原样恢复。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineRegroupOperation(line, chart.judgeLineGroups[1]));
 * ```
 */
export class JudgeLineRegroupOperation extends Operation {
    updatesEditor = true;
    reflows = JudgeLinesEditorLayoutType.grouped;
    originalValue: JudgeLineGroup;
    constructor(public judgeLine: JudgeLine, public value: JudgeLineGroup) {
        super();
        this.originalValue = judgeLine.group;
    }
    do() {
        this.judgeLine.group = this.value;
        this.originalValue?.remove(this.judgeLine);
        this.value?.add(this.judgeLine);
    }
    undo() {
        this.judgeLine.group = this.originalValue;
        this.value?.remove(this.judgeLine);
        this.originalValue?.add(this.judgeLine);
    }
}

/**
 * 新建一个判定线组。
 *
 * 组只是 `chart.judgeLineGroups` 里的一项，没有别的地方需要挂 —— 撤销时
 * 直接把它从末尾摘掉（新组总是追加在最后，索引就是 `length - 1`）。
 *
 * 重名直接判无效：`judgeLineGroups` 是 `Map` 语义的列表（按名字找组），
 * 同名会让"归类"这个动作变得有歧义。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineGroupCreateOperation(chart, "上半"));
 * ```
 */
export class JudgeLineGroupCreateOperation extends Operation {
    updatesEditor = true;
    reflows = JudgeLinesEditorLayoutType.grouped;

    constructor(public chart: Chart, public name: string) {
        super();

        const trimmed = name.trim();

        if (trimmed === "") {
            this.ineffective = true;
            return;
        }

        if (chart.judgeLineGroups.some((group) => group.name === trimmed)) {
            this.ineffective = true;
        }
    }

    do() {
        this.chart.judgeLineGroups.push(new JudgeLineGroup(this.name.trim()));
    }

    undo() {
        const index = this.chart.judgeLineGroups.findIndex(
            (group) => group.name === this.name.trim(),
        );

        if (index >= 0) this.chart.judgeLineGroups.splice(index, 1);
    }
}

/**
 * 新建一条判定线。
 *
 * 线在构造时就已由调用方创建好，`do` 时才真正分配 id、挂进
 * `judgeLines` / `orphanLines` / 第 0 个组，并补出 scaleX/scaleY 扩展序列。
 *
 * @example
 * ```ts
 * const line = new JudgeLine(chart);
 * operations.do(new JudgeLineCreateOperation(chart, line));
 * ```
 */
export class JudgeLineCreateOperation extends Operation {
    reflows = JudgeLinesEditorLayoutType.grouped | JudgeLinesEditorLayoutType.tree | JudgeLinesEditorLayoutType.ordered;
    //judgeLine: JudgeLine;
    // 之前把=写成了:半天不知道咋错了
    constructor(public chart: Chart, public judgeLine: JudgeLine) {
        super();
    }
    do(chart: Chart) {
        const id = this.chart.judgeLines.length;
        this.judgeLine.id = id;
        this.chart.judgeLines.push(this.judgeLine);
        this.chart.orphanLines.push(this.judgeLine);
        this.chart.judgeLineGroups[0].add(this.judgeLine);
        this.judgeLine.extendedLayer.scaleX = chart.createEventNodeSequence(EventType.scaleX, `#${id}.ex.scaleX`);
        this.judgeLine.extendedLayer.scaleY = chart.createEventNodeSequence(EventType.scaleY, `#${id}.ex.scaleY`);
    }
    undo() {
        this.chart.judgeLineGroups[0].remove(this.judgeLine);
        this.chart.judgeLines.splice(this.chart.judgeLines.indexOf(this.judgeLine), 1);
        this.chart.orphanLines.splice(this.chart.orphanLines.indexOf(this.judgeLine), 1);
    }
}

/**
 * 把判定线从谱面中摘下来的内部操作。
 *
 * 不对外导出：单独使用会让后面的线 id 出现空洞，应当走
 * {@linkcode JudgeLineDeleteOperation}。
 */
class JudgeLineRemoveOperation extends Operation {
    readonly originalGroup: JudgeLineGroup;
    constructor(public chart: Chart, public judgeLine: JudgeLine) {
        super();
        if (!this.chart.judgeLines.includes(this.judgeLine)) {
            this.ineffective = true;
        }
        this.originalGroup = judgeLine.group;
    }
    do() {
        /*
         * 线的序列要一并从索引里摘掉。
         *
         * 只 splice 数组的话，被删线的 `#N.alpha` 等 key 还留在 `sequenceMap`
         * 里 —— 全量重算 FP 和错误检查还会扫到这条已经不存在的线。
         */
        for (const seq of this.chart.sequencesOf(this.judgeLine)) {
            this.chart.sequenceMap.delete(seq.id);
        }

        this.chart.judgeLines.splice(this.chart.judgeLines.indexOf(this.judgeLine), 1);
        if (this.chart.orphanLines.includes(this.judgeLine)) {
            this.chart.orphanLines.splice(this.chart.orphanLines.indexOf(this.judgeLine), 1);
        }
        this.originalGroup.remove(this.judgeLine);
    }
    undo() {
        this.chart.judgeLines.splice(this.judgeLine.id, 0, this.judgeLine);
        this.chart.orphanLines.push(this.judgeLine);
        this.originalGroup.add(this.judgeLine);

        // 撤销时按当时的 id 挂回去（后续的 `JudgeLineIdChangeOperation` 会再修正）
        for (const seq of this.chart.sequencesOf(this.judgeLine)) {
            this.chart.sequenceMap.set(seq.id, seq);
        }
    }
}

/**
 * 删除一条判定线，并把后面所有线的 id 依次前移。
 *
 * 是"移除 + 批量改 id"的复合操作，保证 `judgeLines` 里 id 连续。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineDeleteOperation(chart, chart.judgeLines[3]));
 * // 原来 id 为 4、5… 的线会变成 3、4…
 * ```
 */
export class JudgeLineDeleteOperation extends Operation {
    private removed: JudgeLineRemoveOperation;

    constructor(public chart: Chart, public judgeLine: JudgeLine) {
        super();
        this.removed = new JudgeLineRemoveOperation(chart, judgeLine);
        this.ineffective = this.removed.ineffective;
    }

    do(chart: Chart) {
        const index = chart.judgeLines.indexOf(this.judgeLine);

        this.removed.do();

        /*
         * 不能用 `JudgeLineIdChangeOperation` 链：它在**构造时**就按
         * `indexOf` 算好了新 id，而那时线还没删 —— 后面的线全部按旧下标
         * 改名，等于没改（`#2.*` 残留在索引里）。
         *
         * 删完之后按实际下标整段重排，一次到位。
         */
        chart.renumberLinesFrom(Math.max(0, index));
        chart.updateAllFloorPositions();
    }

    undo(chart: Chart) {
        this.removed.undo();
        chart.renumberLinesFrom(this.judgeLine.id);
        chart.updateAllFloorPositions();
    }
}


/**
 * 替换判定线某个事件层上的整条事件序列。
 *
 * `typeStr` 只接受事件层上真实存在的四种类型（`moveX` / `moveY` /
 * `rotate` / `alpha`），速度序列请直接改 `judgeLine.speedSequence`。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineENSChangeOperation(
 *     line, 0, "alpha", chart.createEventNodeSequence(EventType.alpha, "#0.0.alpha")
 * ));
 * ```
 */
export class JudgeLineENSChangeOperation extends Operation {
    originalValue: EventNodeSequence;
    constructor(public judgeLine: JudgeLine, public layerId: number, public typeStr: BasicEventName, public value: EventNodeSequence) {
        super();
        this.originalValue = judgeLine.eventLayers[layerId][typeStr]!;
    }
    do() {
        this.judgeLine.eventLayers[this.layerId][this.typeStr] = this.value;
    }
    undo() {
        this.judgeLine.eventLayers[this.layerId][this.typeStr] = this.originalValue;
    }
}


export type ENSOfTypeName<T extends ExtendedEventTypeName> = {
    "scaleX": EventNodeSequence<number>,
    "scaleY": EventNodeSequence<number>
    "text": EventNodeSequence<string>,
    "color": EventNodeSequence<RGB> 
}[T]
/**
 * 设置或清空判定线的某个扩展层序列（`scaleX` / `scaleY` / `text` / `color`）。
 *
 * `value` 传 `null` 表示移除该扩展层。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineExtendENSChangeOperation(line, "text", textSeq));
 * operations.do(new JudgeLineExtendENSChangeOperation(line, "text", null)); // 移除
 * ```
 */
export class JudgeLineExtendENSChangeOperation<T extends ExtendedEventTypeName> extends Operation {
    originalValue: ENSOfTypeName<T>;
    constructor(public judgeLine: JudgeLine, public typeStr: T, public value: ENSOfTypeName<T> | null) {
        super();
        this.originalValue = judgeLine.extendedLayer[typeStr satisfies keyof ExtendedLayer] as ENSOfTypeName<T>;
    }
    do() {
        // ExtendedLayer的成员是可选的，用undefined表示置空
        this.judgeLine.extendedLayer[this.typeStr] = this.value ?? undefined
    }
    undo() {
        this.judgeLine.extendedLayer[this.typeStr] = this.originalValue
    }

}

/**
 * 把某个 UI（combo / score / bar 等）挂到判定线上。
 *
 * 一个 UI 同时只能挂一条线，挂到新线上会顶掉原来的。
 *
 * @example
 * ```ts
 * operations.do(new UIAttachOperation(chart, chart.judgeLines[0], "combo"));
 * ```
 */
export class UIAttachOperation extends Operation {
    updatesEditor = true;
    constructor(public chart: Chart, public judgeLine: JudgeLine, public ui: UIName) {
        super();
    }
    do() {
        this.chart.attachUIToLine(this.ui, this.judgeLine);
    }
    undo() {
        this.chart.detachUI(this.ui);
    }
}

/**
 * 把某个 UI 从它当前所在的判定线上摘下来。
 *
 * 该 UI 本来就没挂载时操作无效（`ineffective`）。
 *
 * @example
 * ```ts
 * operations.do(new UIDetachOperation(chart, "combo"));
 * ```
 */
export class UIDetachOperation extends Operation {
    updatesEditor = true;
    // ineffective时不会赋值，但这类操作会被跳过
    judgeLine!: JudgeLine;
    constructor(public chart: Chart, public ui: UIName) {
        super();
        const attached = chart[`${ui}Attach` satisfies keyof Chart];
        if (attached) {
            this.judgeLine = attached;
        } else {
            this.ineffective = true;
        }
    }
    do() {
        this.chart.detachUI(this.ui);
    }
    undo() {
        this.chart.attachUIToLine(this.ui, this.judgeLine);
    }
}

/**
 * 一次性摘掉挂在某条判定线上的所有 UI。
 *
 * 挂载关系在构造时快照，撤销时按快照还原。
 *
 * @example
 * ```ts
 * operations.do(new JudgeLineDetachAllUIOperation(chart, chart.judgeLines[2]));
 * ```
 */
export class JudgeLineDetachAllUIOperation extends Operation {
    updatesEditor = true;
    uinames: UIName[];
    constructor(public chart: Chart, public judgeLine: JudgeLine) {
        super();
        this.uinames = chart.queryJudgeLineUI(this.judgeLine);
    }
    do() {
        for (const ui of this.uinames) {
            this.chart.detachUI(ui);
        }
    }
    undo() {
        for (const ui of this.uinames) {
            this.chart.attachUIToLine(ui, this.judgeLine);
        }
    }
}

/**
 * 交换两条判定线的 id **和它们在 `judgeLines` 里的位置**。
 *
 * 为什么不用 {@linkcode JudgeLineIdChangeOperation} 拼：那个是一条一条改的，
 * `sequenceMap.set(新名)` 在 `delete(旧名)` 之前 —— 两条线互换时，「新名」
 * 正好撞上对方的「旧名」，set 会顶掉对方、delete 又把刚设的摘掉，最后
 * 至少丢一条序列（`updateAllFloorPositions` / `checkErrors` 都扫不到它）。
 *
 * 这里一次性走完：先把区间内所有序列的 key 全摘掉，换位置、重排 id，
 * 再按新名字挂回去 —— 中间不存在撞名窗口。
 *
 * **id 始终等于下标**（和 `judgeLines` 的约定一致），所以交换后区间内
 * 每条线都要重新编号，不只是这两条。
 */
/**
 * 把一条判定线在 `judgeLines` 里从下标 `from` 移到 `to`。
 *
 * 移动后区间内的线整体移位，从靠前的下标开始重排 id 与 `sequenceMap`
 * （同 {@linkcode JudgeLineSwapId} 的两阶段摘挂，避免新旧名字撞车），
 * 并刷新所有判定线楼层位置。
 *
 * `from === to` 或任一下标越界时判为无效；撤销等价于一次反向移动，
 * 整段重排仍然是一次操作，可一步撤销 / 重做。
 *
 * @example
 * ```ts
 * // 把第 0 条线拖到第 2 条后面
 * operations.do(new JudgeLineReorderOperation(chart, 0, 2));
 * ```
 */
export class JudgeLineReorderOperation extends Operation {
    updatesEditor = true;
    constructor(
        public chart: Chart,
        public from: number,
        public to: number,
    ) {
        super();
        const length = chart.judgeLines.length;

        if (
            !Number.isInteger(from) ||
            !Number.isInteger(to) ||
            from === to ||
            from < 0 ||
            to < 0 ||
            from >= length ||
            to >= length
        ) {
            this.ineffective = true;
        }
    }

    do(chart: Chart) {
        this.move(chart, this.from, this.to);
    }

    undo(chart: Chart) {
        this.move(chart, this.to, this.from);
    }

    private move(chart: Chart, from: number, to: number): void {
        const lines = chart.judgeLines;
        const [line] = lines.splice(from, 1);

        if (!line) return;

        lines.splice(to, 0, line);
        chart.renumberLinesFrom(Math.min(from, to));
        chart.updateAllFloorPositions();
    }
}

export class JudgeLineSwapId extends Operation {
    constructor(
        public a: JudgeLine,
        public b: JudgeLine,
    ) {
        super();

        if (a === b) this.ineffective = true;
    }

    do(chart: Chart) {
        this.swap(chart);
    }

    /** 交换是自反的，再用一次同样的逻辑即可还原 */
    undo(chart: Chart) {
        this.swap(chart);
    }

    private swap(chart: Chart): void {
        const lines = chart.judgeLines;
        const ia = lines.indexOf(this.a);
        const ib = lines.indexOf(this.b);

        if (ia < 0 || ib < 0) return;

        // 交换在数组里的位置，然后从靠前的那个下标开始整段重排
        lines[ia] = this.b;
        lines[ib] = this.a;

        chart.renumberLinesFrom(Math.min(ia, ib));
        chart.updateAllFloorPositions();
    }
}
