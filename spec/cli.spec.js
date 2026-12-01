import fs from 'fs';
import os from 'os';
import path from 'path';
import process from 'process';
import { spawnSync } from 'child_process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const cli = path.resolve('bin/xlf-translate');
const sample = path.resolve('sample/messages.xlf');
const lang = path.resolve('sample/lang/fr.yml');
const run = args => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

describe('CLI', function() {
    let directory;
    let input;

    beforeEach(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'xlf-translate-'));
        input = path.join(directory, 'messages.xlf');
        fs.copyFileSync(sample, input);
    });

    afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

    it('prints help without requiring files', function() {
        const result = run(['--help']);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('--lang-file');
        expect(result.stdout).toContain('--force');
    });

    it('reports missing required arguments', function() {
        const result = run([input]);
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('--lang-file');
    });

    it('translates with the long language option and preserves existing targets', function() {
        const result = run(['--lang-file', lang, input]);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('Replaced 2 units');
        expect(fs.readFileSync(input, 'utf8')).toContain('<target>Bonjour!</target>');

        const replacement = path.join(directory, 'replacement.yml');
        fs.writeFileSync(replacement, 'localized:\n  component:\n    hello: Salut!\n');
        const second = run(['--lang-file', replacement, input]);
        expect(second.status).toBe(0);
        expect(fs.readFileSync(input, 'utf8')).toContain('<target>Bonjour!</target>');

        const forced = run(['--force', '--lang-file', replacement, input]);
        expect(forced.status).toBe(0);
        expect(fs.readFileSync(input, 'utf8')).toContain('<target>Salut!</target>');
    });

    it('accepts short options and the input encoding', function() {
        fs.writeFileSync(input, fs.readFileSync(sample, 'utf8'), 'utf16le');
        const result = run(['-f', '-e', 'utf16le', '-l', lang, input]);
        expect(result.status).toBe(0);
        const output = fs.readFileSync(input, 'utf8');
        expect(output).toContain('<target>Bonjour!</target>');
        expect(output).toContain('Créé par');
    });
});
