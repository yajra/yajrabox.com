import { execFile } from 'node:child_process';
import { lstat, mkdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { promisify } from 'node:util';
import { docsRoot } from '../src/lib/editions.mjs';
import { editions } from '../src/config/docs.mjs';

const runFile = promisify(execFile);
const refresh = !process.argv.includes('--build') || process.env.CI || process.env.CF_PAGES;
const queue = [...editions];

async function sync({ pkg, version }) {
    const dir = resolve(docsRoot, pkg, version);
    const existing = await lstat(dir).catch(error => {
        if (error.code !== 'ENOENT') throw error;
    });

    if (!existing) {
        await mkdir(dirname(dir), { recursive: true });
        await runFile('git', ['clone', '--depth=1', '--single-branch', '--no-tags', '--branch', version,
            `https://github.com/yajra/${pkg}-docs.git`, dir]);
    } else if (refresh && !existing.isSymbolicLink()) {
        const run = async (...args) => (await runFile('git', args, { cwd: dir })).stdout.trim();
        if (await run('branch', '--show-current') !== version || await run('status', '--porcelain')) {
            throw new Error(`Refusing to update modified or mismatched checkout: ${dir}`);
        }
        await run('pull', '--ff-only', 'origin', version);
    }

    for (const file of ['documentation.md', 'installation.md']) {
        if (!(await readFile(resolve(dir, file), 'utf8')).trim()) throw new Error(`Empty ${dir}/${file}`);
    }
}

async function worker() {
    while (queue.length) await sync(queue.shift());
}

await Promise.all(Array.from({ length: 4 }, worker));
console.log(`Validated ${editions.length} documentation branches.`);
