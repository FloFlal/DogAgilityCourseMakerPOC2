import { describe, expect, it } from 'vitest';
import { exportCourse, importCourse } from '../../services/courseService';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';
import type { BackgroundImage } from '../../types/backgroundImageTypes';

const UUID = '11111111-1111-4111-8111-111111111111';
const OBSTACLE_UUID = '22222222-2222-4222-8222-222222222222';

const makeObstacle = (id: string): Obstacle => ({
    id,
    type: 'jump',
    x: 10,
    y: 20,
    width: 25,
    height: 25,
    fill: '#3b82f6',
    rotation: 0,
});

const makeWaypoint = (id: string, obstacleId: string): Waypoint => ({
    id,
    obstacleId,
    node: 'entry',
    relX: 40,
    relY: -30,
});

const makeBackgroundImage = (id: string): BackgroundImage => ({
    id,
    src: `data:image/png;base64,${id}`,
    name: `${id}.png`,
    x: 260,
    y: 160,
    width: 300,
    height: 200,
    rotation: 0,
    opacity: 0.5,
    visible: true,
    locked: false,
});

const IMAGE_UUID = '33333333-3333-4333-8333-333333333333';

describe('courseService', () => {
    describe('exportCourse', () => {
        it('sérialise le parcours en JSON indenté (obstacles + numéros + images, US-043/US-052)', () => {
            const json = exportCourse(
                [makeObstacle(UUID)],
                [makeWaypoint(OBSTACLE_UUID, UUID)],
                [makeBackgroundImage(IMAGE_UUID)],
            );

            expect(JSON.parse(json)).toEqual({
                obstacles: [makeObstacle(UUID)],
                waypoints: [makeWaypoint(OBSTACLE_UUID, UUID)],
                backgroundImages: [makeBackgroundImage(IMAGE_UUID)],
            });
            expect(json).toContain('\n');
        });

        it('sérialise un parcours vide', () => {
            expect(JSON.parse(exportCourse([], []))).toEqual({ obstacles: [], waypoints: [], backgroundImages: [] });
        });
    });

    describe('importCourse', () => {
        it('importe un parcours valide (format objet avec numéros et images)', () => {
            const json = exportCourse(
                [makeObstacle(UUID)],
                [makeWaypoint(OBSTACLE_UUID, UUID)],
                [makeBackgroundImage(IMAGE_UUID)],
            );
            const result = importCourse(json);

            expect(result.success).toBe(true);
            expect(result.data?.obstacles).toEqual([makeObstacle(UUID)]);
            expect(result.data?.waypoints).toEqual([makeWaypoint(OBSTACLE_UUID, UUID)]);
            expect(result.data?.backgroundImages).toEqual([makeBackgroundImage(IMAGE_UUID)]);
            expect(result.error).toBeUndefined();
        });

        it('accepte le format legacy (tableau simple, sans numéros ni images)', () => {
            const result = importCourse(JSON.stringify([makeObstacle(UUID)]));

            expect(result.success).toBe(true);
            expect(result.data?.obstacles).toEqual([makeObstacle(UUID)]);
            expect(result.data?.waypoints).toEqual([]);
            expect(result.data?.backgroundImages).toEqual([]);
        });

        it('accepte un fichier objet sans images de fond (compatibilité US-043)', () => {
            const json = JSON.stringify({
                obstacles: [makeObstacle(UUID)],
                waypoints: [makeWaypoint(OBSTACLE_UUID, UUID)],
            });
            const result = importCourse(json);

            expect(result.success).toBe(true);
            expect(result.data?.backgroundImages).toEqual([]);
        });

        it('rejette une image de fond invalide (code i18n dédié)', () => {
            const badImage = { ...makeBackgroundImage(IMAGE_UUID), id: 'not-a-uuid' };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [], [badImage]));

            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('import.errors.validationFailed');
            expect(result.error?.issues?.[0]).toEqual({
                path: 'backgroundImages.0.id',
                code: 'import.errors.backgroundId',
            });
        });

        it('rejette une opacité d\u2019image de fond hors bornes (code i18n dédié)', () => {
            const badImage = { ...makeBackgroundImage(IMAGE_UUID), opacity: 1.5 };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [], [badImage]));

            expect(result.success).toBe(false);
            expect(result.error?.issues?.[0]).toEqual({
                path: 'backgroundImages.0.opacity',
                code: 'import.errors.backgroundOpacity',
            });
        });

        it('accepte une image de fond sans verrou et le défaut vaut false (US-053)', () => {
            const imageWithoutLock = { ...makeBackgroundImage(IMAGE_UUID) } as Record<string, unknown>;

            delete imageWithoutLock.locked;

            const json = JSON.stringify({
                obstacles: [makeObstacle(UUID)],
                waypoints: [],
                backgroundImages: [imageWithoutLock],
            });
            const result = importCourse(json);

            expect(result.success).toBe(true);
            expect(result.data?.backgroundImages).toEqual([{ ...makeBackgroundImage(IMAGE_UUID), locked: false }]);
        });

        it('préserve le verrou d\u2019une image de fond importée (US-053)', () => {
            const lockedImage = { ...makeBackgroundImage(IMAGE_UUID), locked: true };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [], [lockedImage]));

            expect(result.success).toBe(true);
            expect(result.data?.backgroundImages).toEqual([lockedImage]);
        });

        it('rejette un verrou d\u2019image de fond invalide (code i18n dédié, US-053)', () => {
            const badImage = { ...makeBackgroundImage(IMAGE_UUID), locked: 'yes' as unknown as boolean };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [], [badImage]));

            expect(result.success).toBe(false);
            expect(result.error?.issues?.[0]).toEqual({
                path: 'backgroundImages.0.locked',
                code: 'import.errors.backgroundLocked',
            });
        });

        it('supprime les numéros rattachés à un obstacle absent du fichier', () => {
            const orphan: Waypoint = { ...makeWaypoint(OBSTACLE_UUID, UUID), obstacleId: '99999999-9999-4999-8999-999999999999' };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [orphan]));

            expect(result.success).toBe(true);
            expect(result.data?.waypoints).toEqual([]);
        });

        it('rejette un JSON invalide', () => {
            const result = importCourse('{not json');

            expect(result.success).toBe(false);
            expect(result.error).toEqual({ code: 'import.errors.invalidJson' });
        });

        it('rejette un format ni tableau ni objet de parcours', () => {
            const result = importCourse('"just a string"');

            expect(result.success).toBe(false);
            expect(result.error).toEqual({ code: 'import.errors.invalidFormat' });
        });

        it('rejette un objet de parcours sans obstacles', () => {
            const result = importCourse('{"waypoints":[]}');

            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('import.errors.validationFailed');
            expect(result.error?.issues?.length).toBeGreaterThan(0);
        });

        it('rejette un obstacle invalide', () => {
            const result = importCourse('[{"id": "not-a-uuid", "type": "jump"}]');

            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('import.errors.validationFailed');
            expect(result.error?.issues?.length).toBeGreaterThan(0);
        });

        it('rejette un numéro invalide (code i18n dédié)', () => {
            const badWaypoint = { ...makeWaypoint('not-a-uuid', UUID) };
            const result = importCourse(exportCourse([makeObstacle(UUID)], [badWaypoint]));

            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('import.errors.validationFailed');
            expect(result.error?.issues?.[0]).toEqual({
                path: 'waypoints.0.id',
                code: 'import.errors.waypointId',
            });
        });
    });
});
