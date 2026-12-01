import * as cheerio from 'cheerio';
import fs from 'fs';
import { beforeEach, describe, expect, it } from 'vitest';
import translate from '../src/translate.js';

const lang = {
    'localized': {
        'component': {
            'hello': 'Bonjour!',
            'goodbye': 'Au Revoir!',
            '1': 'un'
        }
    }
};

describe('translate', function() {
    let messages;
    let units;

    const target = (index, text) => units.eq(index).find('target').text(text);

    beforeEach(() => {
        const messageData = fs.readFileSync('./sample/messages.xlf', { encoding: 'utf-8' });
        messages = cheerio.load(messageData, { xmlMode: true, decodeEntities: false });
        units = messages('trans-unit');
    });

    it('fills tagged units', function() {
        translate(messages, lang);

        expect(target(1)).toBe(lang.localized.component.hello);
        expect(target(2)).toBe(lang.localized.component.goodbye);
        expect(target(3)).toBe(lang.localized.component['1']);
    });

    it('skips translated tagged units', function() {
        target(1, 'Foo');

        translate(messages, lang);

        expect(target(1)).toBe('Foo');
    });

    it('overwrites translated tagged units with force', function() {
        target(1, 'Foo');

        translate(messages, lang, true);

        expect(target(1)).toBe(lang.localized.component.hello);
    });

    it('skips regular units', function() {
        translate(messages, lang);

        expect(target(0)).toBe('');
    });

    it('skips units with interpolations', function() {
        translate(messages, lang);

        expect(target(4)).toBe('');
    });

    it('outputs interpolations', function() {
        translate(messages, lang);

        expect(units.eq(4).find('source').html()).toBe('Créé par <x id="INTERPOLATION"/> le <x id="INTERPOLATION_1"/>');
    });

    describe('with no target', function() {
        beforeEach(() => {
            const messageData = fs.readFileSync('./sample/messages.no-target.xlf', { encoding: 'utf-8' });
            messages = cheerio.load(messageData, { xmlMode: true, decodeEntities: false });
            units = messages('trans-unit');
        });

        it('fills tagged units', function() {
            translate(messages, lang);

            expect(target(1)).toBe(lang.localized.component.hello);
            expect(target(2)).toBe(lang.localized.component.goodbye);
        });

        it('does not add targets to non-tagged units', function() {
            translate(messages, lang);

            expect(units.eq(0).find('target')).toHaveLength(0);
        });

        it('does not add targets to tagged units without translations', function() {
            translate(messages, lang);

            expect(units.eq(3).find('target')).toHaveLength(0);
        });
    });

    describe('with custom trans-unit IDs', function() {
        const customLang = {
            ngb: {
                alert: { close: 'Fermer', existing: 'Existant', ignored: 'ID', invalid: 'Invalid' },
                pagination: { page: 'Page' }
            },
            app: { meaning: 'Sens' }
        };

        beforeEach(() => {
            const messageData = fs.readFileSync('./sample/messages-ngb.xlf', { encoding: 'utf-8' });
            messages = cheerio.load(messageData, { xmlMode: true, decodeEntities: false });
            units = messages('trans-unit');
        });

        it('translates IDs without meaning notes and gives meaning precedence', function() {
            const stats = translate(messages, customLang);

            expect(stats).toEqual({ count: 3, skip: 1 });
            expect(target(0)).toBe('Fermer');
            expect(target(1)).toBe('Page');
            expect(units.eq(1).find('source').html()).toBe('Page <x id="INTERPOLATION" equiv-text="{{page}}"/>');
            expect(target(2)).toBe('Déjà traduit');
            expect(units.eq(3).find('target')).toHaveLength(0);
            expect(target(4)).toBe('Sens');
            expect(units.eq(5).find('target')).toHaveLength(0);
            expect(units.eq(6).find('target')).toHaveLength(0);
        });

        it('overwrites existing targets only when forced', function() {
            const stats = translate(messages, customLang, true);

            expect(stats).toEqual({ count: 4, skip: 0 });
            expect(target(2)).toBe('Existant');
        });
    });

});
