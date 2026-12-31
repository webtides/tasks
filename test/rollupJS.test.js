import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import rollupJS from '../src/tasks/rollupJS.js';

test('prefer a local browser package unless built-ins are requested', async (t) => {
	const dir = await mkdtemp(join(tmpdir(), 'rollup-js-'));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const input = join(dir, 'main.js');
	const local = join(dir, 'node_modules', 'path');
	await mkdir(local, { recursive: true });
	await writeFile(join(local, 'index.js'), 'export default "browser";');
	await writeFile(input, "export { default } from 'path';");

	for (const resolveOptions of [{}, { preferBuiltins: true }]) {
		const { output } = await rollupJS({
			inputOptions: { input },
			outputOptions: { dir, entryFileNames: 'bundle.js', sourcemap: false },
			babelOptions: { babelHelpers: 'bundled', configFile: false },
			watchOptions: false,
			resolveOptions,
		});
		assert.deepEqual(output[0].imports, resolveOptions.preferBuiltins ? ['path'] : []);
	}
});
