import { describe, expect, it } from 'bun:test';

import { EventEndNode, EventStartNode } from '../src/event';

/**
 * `EventEndNode.parentSeq` 必须始终跟随它前面的 `EventStartNode`。
 *
 * 实现方式是**访问器**：`get parentSeq() { return this.previous?.parentSeq ?? null }`，
 * `set parentSeq() {}` 故意空实现。只要访问器活着，链表一接好就自动同步。
 *
 * 坑在于基类 `EventNodeLike` 里那句
 *
 *     parentSeq!: EventNodeSequence<VT>;
 *
 * 带 `!` 断言、又没有初始化器。`useDefineForClassFields: true`（target ES2022 的默认值）
 * 下它**会被发射**成 `Object.defineProperty(this, 'parentSeq', { value: undefined, … })`，
 * 在实例上盖出一个自有数据属性，把子类原型上的访问器**整个遮蔽**：setter 不再执行、
 * getter 也不再被调用。于是 end 节点的 `parentSeq` 恒为 undefined。
 *
 * 下游（kipphi-apparatus）现在直接消费 TypeScript 源码，Vite 按 ES2022 语义转译 ——
 * 以前从构建产物里拿（字段被擦除）时看不出问题，换成直接吃源码后才暴露：
 * 画布上点某些事件节点时 `selectedNode.parentSeq` 是 undefined，事件面板显示"没选中事件"。
 *
 * 修法：把基类那两个只有声明的字段改成 `declare`（只声明类型、不发射）。
 */
describe('EventEndNode.parentSeq', () => {
    const createPair = () => {
        const start = new EventStartNode([4, 0, 1], 1);
        const end = new EventEndNode([4, 0, 1], 1);

        // 链表：end 的 previous 指回 start（真实用法里由 EventNodeSequence 串起来）
        (end as unknown as { previous: unknown }).previous = start;

        return { start, end };
    };

    it('does not get shadowed by an own data property', () => {
        const { end } = createPair();

        const own = Object.getOwnPropertyDescriptor(end, 'parentSeq');

        expect(own).toBeUndefined();
    });

    it('reads the parentSeq of the preceding start node', () => {
        const { start, end } = createPair();

        // 这里用一个假 sequence 就够了：只验"读到的和 start 是同一个引用"
        const sequence = { type: 'moveX', id: 'test-sequence' } as never;

        start.parentSeq = sequence;

        expect(end.parentSeq).toBe(sequence);
    });

    it('tracks later changes of the start node too', () => {
        const { start, end } = createPair();

        const first = { type: 'moveX', id: 'first' } as never;
        const second = { type: 'alpha', id: 'second' } as never;

        start.parentSeq = first;
        expect(end.parentSeq).toBe(first);

        start.parentSeq = second;
        expect(end.parentSeq).toBe(second);
    });
});
