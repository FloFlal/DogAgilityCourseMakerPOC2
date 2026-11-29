import { describe, expect, it } from 'vitest';
import { exportCourse, importCourse } from '../../services/courseService';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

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

describe('courseService', () => {
    describe('exportCourse', () => {
        it('sérialise le parcours en JSON indenté (obstacles + numéros, US-043)', () => {
            const json = exportCourse([makeObstacle(UUID)], [makeWaypoint(OBSTACLE_UUID, UUID)]);

            expect(JSON.parse(json)).toEqual({
                obstacles: [makeObstacle(UUID)],
                waypoints: [makeWaypoint(OBSTACLE_UUID, UUID)],
            });
            expect(json).toContain('\n');
        });

        it('sérialise un parcours vide', () => {
            expect(JSON.parse(exportCourse([], []))).toEqual({ obstacles: [], waypoints: [] });
        });
    });

    describe('importCourse', () => {
        it('importe un parcours valide (format objet avec numéros)', () => {
            const json = exportCourse([makeObstacle(UUID)], [makeWaypoint(OBSTACLE_UUID, UUID)]);
            const result = importCourse(json);

            expect(result.success).toBe(true);
            expect(result.data?.obstacles).toEqual([makeObstacle(UUID)]);
            expect(result.data?.waypoints).toEqual([makeWaypoint(OBSTACLE_UUID, UUID)]);
            expect(result.error).toBeUndefined();
        });

        it('accepte le format legacy (tableau simple, sans numéros)', () => {
            const result = importCourse(JSON.stringify([makeObstacle(UUID)]));

            expect(result.success).toBe(true);
            expect(result.data?.obstacles).toEqual([makeObstacle(UUID)]);
            expect(result.data?.waypoints).toEqual([]);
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
