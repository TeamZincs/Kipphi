#!/usr/bin/env bun
/**
 * kipphi 发布脚本：更新版本号与生成的类型声明 → 提交 → 打 tag → 推送。
 *
 * 推送 `v<version>` tag 后由 GitHub Actions 的 publish workflow 发布到 npm。
 *
 * 用法：bun scripts/release.mjs <version> [--yes] [--no-push]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const argv = process.argv.slice(2);
let version = '';
let yes = false;
let noPush = false;

for (const arg of argv) {
    if (arg === '--yes' || arg === '-y') yes = true;
    else if (arg === '--no-push') noPush = true;
    else if (arg.startsWith('-')) throw new Error(`未知参数: ${arg}`);
    else if (!version) version = arg;
    else throw new Error(`多余参数: ${arg}`);
}

if (!version) throw new Error('缺少版本号。用法: bun scripts/release.mjs <version>');
if (!VERSION_RE.test(version)) throw new Error(`版本号格式不对: ${version}`);

function run(cmd, args, options = {}) {
    return execFileSync(cmd, args, { cwd: ROOT, stdio: options.capture ? 'pipe' : 'inherit', encoding: 'utf8' });
}

function git(...args) {
    return run('git', args, { capture: true }).trim();
}

function assertClean() {
    const status = git('status', '--porcelain', '--untracked-files=no');
    if (status) throw new Error(`有未提交的改动，先处理干净:\n${status}`);

    const branch = git('branch', '--show-current');
    if (branch !== 'main') throw new Error(`当前分支是 ${branch || '(detached)'}，发布需要在 main 分支`);
}

function assertTagFree(tag) {
    try {
        git('rev-parse', '-q', '--verify', `refs/tags/${tag}`);
        throw new Error(`已经存在 tag ${tag}`);
    } catch (error) {
        if (!String(error.message).includes('已经存在')) return;
        throw error;
    }
}

async function confirm(question) {
    if (yes) return;

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question(`${question} (y/N) `)).trim().toLowerCase();
    rl.close();

    if (answer !== 'y' && answer !== 'yes') {
        console.log('已取消');
        process.exit(0);
    }
}

assertClean();
assertTagFree(`v${version}`);

const pkgFile = join(ROOT, 'package.json');
const pkg = JSON.parse(readFileSync(pkgFile, 'utf8').replace(/^\uFEFF/, ''));
if (pkg.version === version) throw new Error(`版本号已经是 ${version}`);

const pkgRaw = readFileSync(pkgFile, 'utf8');
const updated = pkgRaw.replace(/^([ 	]*"version"[ 	]*:[ 	]*")[^"]+(")/m, `$1${version}$2`);
if (updated === pkgRaw) throw new Error('未能更新 package.json 的 version 字段');
writeFileSync(pkgFile, updated);

// src/version.ts 里的 VERSION 是 KPAJSON 格式版本号（3.0.0 对应 300000），
// 不是包版本号，不随每次发版变化。

// index.d.ts 是发布产物的一部分，改源码后必须重新生成
if (!existsSync(join(ROOT, 'node_modules/typescript/bin/tsc'))) {
    throw new Error('缺少 typescript，先执行 bun install');
}
run('bun', ['run', 'types']);

git('add', 'package.json', 'index.d.ts');
git('commit', '-m', `chore: bump to ${version}`);
git('tag', `v${version}`);

console.log(`[kipphi] 已提交并打 tag v${version}`);

if (noPush) {
    console.log('已跳过推送（--no-push）');
    process.exit(0);
}

await confirm(`确认推送 kipphi main 和 tag v${version}？`);
git('push', 'origin', 'HEAD');
git('push', 'origin', `refs/tags/v${version}`);
console.log(`[kipphi] 已推送，等待 GitHub Actions 发布 kipphi@${version}`);
