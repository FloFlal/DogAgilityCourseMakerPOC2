import { describe, expect, it, beforeEach, vi } from 'vitest';
import { loadStoredColors, saveStoredColors } from '../../services/colorStorage';

/**
 * Unit tests of the color persistence service (US-036): colors live in
 * localStorage, never in the course import/export format.
 */
describe('colorStorage (US-036)', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('returns an empty object when nothing is stored', () => {
        expect(loadStoredColors()).toEqual({});
    });

    it('stores and reads back both colors', () => {
        saveStoredColors({ primaryColor: '#aabbcc', secondaryColor: '#ddeeff' });

        expect(loadStoredColors()).toEqual({ primaryColor: '#aabbcc', secondaryColor: '#ddeeff' });
    });

    it('ignores corrupted JSON and invalid color values', () => {
        window.localStorage.setItem('dogAgilityCourseMaker.colors', '{not json');
        expect(loadStoredColors()).toEqual({});

        window.localStorage.setItem('dogAgilityCourseMaker.colors', JSON.stringify({ primaryColor: 'red', secondaryColor: 42 }));
        expect(loadStoredColors()).toEqual({});
    });

    it('never throws when localStorage is unavailable', () => {
        vi.stubGlobal('localStorage', {
            getItem: (): string => {
                throw new Error('unavailable');
            },
            setItem: (): void => {
                throw new Error('unavailable');
            },
        });

        try {
            expect(() => saveStoredColors({ primaryColor: '#aabbcc', secondaryColor: '#ddeeff' })).not.toThrow();
            expect(loadStoredColors()).toEqual({});
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
