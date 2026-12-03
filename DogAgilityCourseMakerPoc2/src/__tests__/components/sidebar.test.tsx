import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Sidebar } from '../../components/sidebar';
import { useDrawingStore } from '../../store/useDrawingStore';

describe('Sidebar tunnel tools (US-020)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            primaryColor: '#3b82f6',
            currentShapeType: null,
            importError: null,
        });
    });

    it('offers one dedicated button per tunnel length', () => {
        render(<Sidebar />);

        for (const label of [/tunnel 6 m/i, /tunnel 5 m/i, /tunnel 4 m/i, /tunnel 3 m/i]) {
            expect(screen.getByRole('button', { name: label })).toBeTruthy();
        }
    });

    it('arms the matching tunnel tool when a tunnel button is clicked', () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: /tunnel 5 m/i }));

        expect(useDrawingStore.getState().currentShapeType).toBe('tunnel5m');
        expect(screen.getByRole('button', { name: /tunnel 5 m/i }).getAttribute('aria-pressed')).toBe('true');
    });
});

describe('Sidebar accessibilité', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            primaryColor: '#3b82f6',
            currentShapeType: 'jump',
            importError: null,
        });
    });

    it("les boutons d'outils exposent aria-pressed", () => {
        render(<Sidebar />);

        const jump = screen.getByRole('button', { name: /haie/i });

        expect(jump.getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByRole('button', { name: /bascule/i }).getAttribute('aria-pressed')).toBe('false');
    });

    it("aria-pressed bascule quand l'outil change", () => {
        render(<Sidebar />);

        const seesaw = screen.getByRole('button', { name: /bascule/i });

        fireEvent.click(seesaw);

        expect(seesaw.getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByRole('button', { name: /haie/i }).getAttribute('aria-pressed')).toBe('false');
    });

    it("changer d'outil désélectionne l'obstacle courant", () => {
        useDrawingStore.setState({ obstacles: [], selectedId: 'obstacle-1', currentShapeType: 'jump' });
        render(<Sidebar />);

        expect(screen.getByRole('button', { name: /supprimer l'obstacle/i })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /bascule/i }));

        expect(useDrawingStore.getState().selectedId).toBeNull();
        expect(useDrawingStore.getState().currentShapeType).toBe('seesaw');
        expect(screen.queryByRole('button', { name: /supprimer l'obstacle/i })).toBeNull();
    });

    it("re-cliquer l'outil actif le désélectionne", () => {
        render(<Sidebar />);

        const seesaw = screen.getByRole('button', { name: /bascule/i });

        fireEvent.click(seesaw);
        fireEvent.click(seesaw);

        expect(useDrawingStore.getState().currentShapeType).toBeNull();
        expect(seesaw.getAttribute('aria-pressed')).toBe('false');
        expect(screen.getByRole('button', { name: /haie/i }).getAttribute('aria-pressed')).toBe('false');
    });

    it("armer un outil désélectionne l'obstacle courant", () => {
        useDrawingStore.setState({ obstacles: [], selectedId: 'obstacle-1', currentShapeType: null });
        render(<Sidebar />);

        expect(screen.queryByRole('button', { name: /supprimer l'obstacle/i })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /bascule/i }));

        expect(useDrawingStore.getState().selectedId).toBeNull();
    });

    it('les sections sont des groupes labellisés (après ouverture)', () => {
        render(<Sidebar />);

        expect(screen.getByRole('group', { name: /choix de l'outil/i })).toBeTruthy();

        // Sections closed by default: open them via their accordion title
        fireEvent.click(screen.getByRole('button', { name: 'Couleurs' }));
        expect(screen.getByRole('group', { name: /choix de la couleur/i })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Import/Export' }));
        expect(screen.getByRole('group', { name: /import et export/i })).toBeTruthy();
    });

    it("chaque bouton d'outil affiche le schéma de l'obstacle (décoratif)", () => {
        render(<Sidebar />);

        for (const type of ['jump', 'oxer', 'longJump', 'seesaw', 'dogWalk', 'aFrame', 'tire', 'wall', 'weavePols', 'semiWeavePols']) {
            const icon = screen.getByTestId(`obstacle-icon-${type}`);

            expect(icon.getAttribute('aria-hidden')).toBe('true');
        }
    });

    it("l'accordéon ouvre une seule section à la fois (outils ouvert par défaut)", () => {
        render(<Sidebar />);

        expect(screen.getByRole('button', { name: 'Outils' }).getAttribute('aria-expanded')).toBe('true');
        expect(screen.getByRole('button', { name: 'Couleurs' }).getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(screen.getByRole('button', { name: 'Couleurs' }));

        expect(screen.getByRole('button', { name: 'Couleurs' }).getAttribute('aria-expanded')).toBe('true');
        expect(screen.getByRole('button', { name: 'Outils' }).getAttribute('aria-expanded')).toBe('false');
    });

    it("re-cliquer le titre ouvert referme la section (aucune ouverte)", () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: 'Outils' }));

        expect(screen.getByRole('button', { name: 'Outils' }).getAttribute('aria-expanded')).toBe('false');
    });

    it("l'erreur d'import est une alerte accessible avec bouton labellisé", () => {
        useDrawingStore.setState({ importError: { code: 'import.errors.invalidJson' } });
        render(<Sidebar />);

        const alert = screen.getByRole('alert');

        // Le code i18n structuré est traduit dans la langue de la suite (fr).
        expect(alert.textContent).toContain('Syntaxe JSON invalide');
        expect(screen.getByRole('button', { name: /fermer le message/i })).toBeTruthy();
    });

    it("l'erreur de validation liste ses détails repliés (path + message traduit)", () => {
        useDrawingStore.setState({
            importError: {
                code: 'import.errors.validationFailed',
                issues: [
                    { path: '0.width', code: 'import.errors.widthPositive' },
                    { path: '1.fill', code: 'import.errors.fillHexColor' },
                ],
            },
        });
        render(<Sidebar />);

        const alert = screen.getByRole('alert');

        expect(alert.textContent).toContain('Le fichier de parcours contient des données invalides');
        const summary = screen.getByText(/Détails de la validation \(2\)/);
        const details = summary.closest('details');
        expect(details).toBeTruthy();
        // Details are collapsed by default: the summary click expands them.
        expect(details?.hasAttribute('open')).toBe(false);

        fireEvent.click(summary);

        expect(details?.hasAttribute('open')).toBe(true);
        // Each issue keeps its dotted path and its translated message.
        expect(screen.getByText(/0\.width:/)).toBeTruthy();
        expect(screen.getByText(/La largeur de l’obstacle doit être positive/)).toBeTruthy();
        expect(screen.getByText(/1\.fill:/)).toBeTruthy();
        expect(screen.getByText(/La couleur de remplissage doit être un code hexadécimal valide/)).toBeTruthy();
    });

    it('les champs couleur ont des labels associés (US-036)', () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: 'Couleurs' }));

        const primaryLabel = document.querySelector('label[for="primary-color"]');
        const primaryInput = document.getElementById('primary-color');
        const secondaryLabel = document.querySelector('label[for="secondary-color"]');
        const secondaryInput = document.getElementById('secondary-color');

        expect(primaryLabel).toBeTruthy();
        expect(primaryInput?.tagName).toBe('INPUT');
        expect(secondaryLabel).toBeTruthy();
        expect(secondaryInput?.tagName).toBe('INPUT');
    });

    it('le bouton de suppression est accessible par son nom', () => {
        useDrawingStore.setState({ obstacles: [], selectedId: 'a' });
        render(<Sidebar />);

        expect(screen.getByRole('button', { name: /supprimer l'obstacle/i })).toBeTruthy();
    });

    it("les icônes décoratives sont cachées aux lecteurs d'écran", () => {
        render(<Sidebar />);

        const icons = document.querySelectorAll('aside svg[aria-hidden="true"]');

        expect(icons.length).toBeGreaterThan(0);
    });
});

describe('Sidebar overlay auto-close (US-038)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            currentShapeType: null,
            importError: null,
        });
    });

    it('closing the menu is requested only when a tool is armed', () => {
        const onClose = vi.fn();
        useDrawingStore.setState({ currentShapeType: 'jump' });
        render(<Sidebar onClose={onClose} />);

        // Disarming the active tool keeps the menu open.
        fireEvent.click(screen.getByRole('button', { name: /haie/i }));
        expect(useDrawingStore.getState().currentShapeType).toBeNull();
        expect(onClose).not.toHaveBeenCalled();

        // Arming a tool closes the menu.
        fireEvent.click(screen.getByRole('button', { name: /bascule/i }));
        expect(useDrawingStore.getState().currentShapeType).toBe('seesaw');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('changing from one tool to another closes the menu once', () => {
        const onClose = vi.fn();
        useDrawingStore.setState({ currentShapeType: 'tunnel5m' });
        render(<Sidebar onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: /tunnel 3 m/i }));

        expect(useDrawingStore.getState().currentShapeType).toBe('tunnel3m');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('the menu stays open when no onClose handler is provided (desktop)', () => {
        render(<Sidebar />);

        expect(() => fireEvent.click(screen.getByRole('button', { name: /bascule/i }))).not.toThrow();
        expect(useDrawingStore.getState().currentShapeType).toBe('seesaw');
    });
});

describe('Sidebar color inputs (US-036)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            currentShapeType: null,
            importError: null,
            primaryColor: '#1155FF',
            secondaryColor: '#F59E0B',
        });
        window.localStorage.clear();
    });

    it('exposes two independent labeled color inputs', () => {
        render(<Sidebar />);

        const primary = screen.getByLabelText('Couleur primaire') as HTMLInputElement;
        const secondary = screen.getByLabelText('Couleur secondaire') as HTMLInputElement;

        expect(primary.getAttribute('type')).toBe('color');
        expect(secondary.getAttribute('type')).toBe('color');
        // jsdom normalizes the value of a color input to lowercase.
        expect(primary.value.toLowerCase()).toBe('#1155ff');
        expect(secondary.value.toLowerCase()).toBe('#f59e0b');
    });

    it('updates the global colors and persists them in localStorage', () => {
        render(<Sidebar />);

        fireEvent.change(screen.getByLabelText('Couleur primaire'), { target: { value: '#ff0000' } });
        fireEvent.change(screen.getByLabelText('Couleur secondaire'), { target: { value: '#00ff00' } });

        const state = useDrawingStore.getState();
        expect(state.primaryColor).toBe('#ff0000');
        expect(state.secondaryColor).toBe('#00ff00');

        const stored = JSON.parse(window.localStorage.getItem('dogAgilityCourseMaker.colors') ?? '{}');
        expect(stored).toEqual({ primaryColor: '#ff0000', secondaryColor: '#00ff00' });
    });
});

describe('Sidebar field section (US-033)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            currentShapeType: null,
            importError: null,
            fieldWidthMeters: 20,
            fieldLengthMeters: 40,
            cellSizeMeters: 1,
        });
    });

    it('exposes the field dimensions with the default official ring (20 m x 40 m)', () => {
        render(<Sidebar />);

        const width = screen.getByLabelText(/Largeur \(m\)/i) as HTMLInputElement;
        const length = screen.getByLabelText(/Longueur \(m\)/i) as HTMLInputElement;

        expect(width.value).toBe('20');
        expect(length.value).toBe('40');
    });

    it('updates the field dimensions on blur, not on each keystroke (US-037)', () => {
        render(<Sidebar />);

        const width = screen.getByLabelText(/Largeur \(m\)/i) as HTMLInputElement;
        const length = screen.getByLabelText(/Longueur \(m\)/i) as HTMLInputElement;

        // Typing alone must not commit: the user can clear the field to
        // type a new dimension without the field resizing in between.
        fireEvent.change(width, { target: { value: '' } });
        expect(useDrawingStore.getState().fieldWidthMeters).toBe(20);

        fireEvent.change(width, { target: { value: '15' } });
        fireEvent.change(length, { target: { value: '30' } });
        expect(useDrawingStore.getState().fieldWidthMeters).toBe(20);
        expect(useDrawingStore.getState().fieldLengthMeters).toBe(40);

        fireEvent.blur(width);
        fireEvent.blur(length);

        expect(useDrawingStore.getState().fieldWidthMeters).toBe(15);
        expect(useDrawingStore.getState().fieldLengthMeters).toBe(30);
    });

    it('updates the grid cell size in whole meters on blur', () => {
        render(<Sidebar />);

        const cell = screen.getByLabelText(/Cellule de grille \(m\)/i) as HTMLInputElement;

        fireEvent.change(cell, { target: { value: '2' } });
        expect(useDrawingStore.getState().cellSizeMeters).toBe(1);

        fireEvent.blur(cell);

        expect(useDrawingStore.getState().cellSizeMeters).toBe(2);
    });

    it('falls back to the integer part then to the old value on invalid blur (US-037)', () => {
        render(<Sidebar />);

        const width = screen.getByLabelText(/Largeur \(m\)/i) as HTMLInputElement;

        // Non-integer value: the integer part is committed.
        fireEvent.change(width, { target: { value: '12.9' } });
        fireEvent.blur(width);
        expect(useDrawingStore.getState().fieldWidthMeters).toBe(12);

        // Still invalid (empty): the previous value is restored.
        fireEvent.change(width, { target: { value: '' } });
        fireEvent.blur(width);
        expect(useDrawingStore.getState().fieldWidthMeters).toBe(12);

        // Still invalid (< 1): the previous value is restored.
        fireEvent.change(width, { target: { value: '0' } });
        fireEvent.blur(width);
        expect(useDrawingStore.getState().fieldWidthMeters).toBe(12);
    });

    it('commits the field dimensions on Enter, like on blur (US-037)', () => {
        render(<Sidebar />);

        const width = screen.getByLabelText(/Largeur \(m\)/i) as HTMLInputElement;

        fireEvent.change(width, { target: { value: '25' } });
        fireEvent.keyDown(width, { key: 'Enter' });

        expect(useDrawingStore.getState().fieldWidthMeters).toBe(25);
    });
});

describe('Sidebar trajectory tools (US-043)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            waypoints: [],
            selectedWaypointId: null,
            selectedId: null,
            currentShapeType: null,
            importError: null,
        });
    });

    it('offers the number placement and trajectory adjustment tools', () => {
        render(<Sidebar />);

        expect(screen.getByRole('button', { name: 'Numéros du parcours' })).toBeTruthy();
        expect(screen.getByRole('button', { name: /ajustement des trajectoires/i })).toBeTruthy();
    });

    it('arms the waypoint tool on click', () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: 'Numéros du parcours' }));

        expect(useDrawingStore.getState().currentShapeType).toBe('waypoint');
        expect(screen.getByRole('button', { name: 'Numéros du parcours' }).getAttribute('aria-pressed')).toBe('true');
    });

    it('arms the trajectory adjustment tool on click', () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: /ajustement des trajectoires/i }));

        expect(useDrawingStore.getState().currentShapeType).toBe('trajectory');
        expect(screen.getByRole('button', { name: /ajustement des trajectoires/i }).getAttribute('aria-pressed')).toBe('true');
    });

    it('disables the delete-all button when there is no number', () => {
        render(<Sidebar />);

        expect(
            (screen.getByRole('button', { name: /supprimer tous les numéros/i }) as HTMLButtonElement).disabled,
        ).toBe(true);
    });

    it('deletes every number when the delete-all button is clicked', () => {
        useDrawingStore.setState({
            waypoints: [
                { id: 'w1', obstacleId: 'o1', node: 'entry', relX: 0, relY: 0 },
                { id: 'w2', obstacleId: 'o1', node: 'exit', relX: 10, relY: 0 },
            ],
        });

        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: /supprimer tous les numéros/i }));

        expect(useDrawingStore.getState().waypoints).toHaveLength(0);
    });
});

describe('Sidebar scrolling (US-046)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            selectedId: null,
            importError: null,
            currentShapeType: null,
        });
    });

    it('scrolls the section area under a fixed header so every tool stays reachable', () => {
        const { container } = render(<Sidebar />);

        const aside = container.querySelector('aside');
        const scrollable = aside?.querySelector('.overflow-y-auto');

        expect(scrollable).toBeTruthy();
        // The scrollable area fills the remaining height below the header.
        expect(scrollable?.className).toContain('flex-1');
        expect(scrollable?.className).toContain('min-h-0');
        // The tool buttons live inside the scrollable area.
        expect(scrollable?.querySelector('button')).toBeTruthy();
    });
});

describe('Sidebar background image lock (US-053)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            backgroundImages: [
                {
                    id: 'img-1',
                    src: 'data:image/png;base64,AAAA',
                    name: 'ground.png',
                    x: 10,
                    y: 20,
                    width: 300,
                    height: 200,
                    rotation: 0,
                    opacity: 0.5,
                    visible: true,
                    locked: false,
                },
            ],
            selectedBackgroundImageId: null,
            currentShapeType: null,
            importError: null,
        });
    });

    it('exposes a lock button per image with aria-pressed', () => {
        render(<Sidebar />);

        // The images live in a collapsed accordion section: open it first.
        fireEvent.click(screen.getByRole('button', { name: 'Images de fond' }));

        const lock = screen.getByRole('button', { name: /verrouiller l.image ground\.png/i });

        expect(lock.getAttribute('aria-pressed')).toBe('false');
    });

    it('locks the image on click and offers to unlock it afterwards', () => {
        render(<Sidebar />);

        fireEvent.click(screen.getByRole('button', { name: 'Images de fond' }));

        fireEvent.click(screen.getByRole('button', { name: /verrouiller l.image ground\.png/i }));

        expect(useDrawingStore.getState().backgroundImages[0].locked).toBe(true);
        expect(
            screen.getByRole('button', { name: /d.verrouiller l.image ground\.png/i }).getAttribute('aria-pressed'),
        ).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: /d.verrouiller l.image ground\.png/i }));

        expect(useDrawingStore.getState().backgroundImages[0].locked).toBe(false);
    });
});
