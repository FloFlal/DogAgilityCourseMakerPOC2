import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDrawingStore } from '../store/useDrawingStore';
import {
    selectCellSizeMeters,
    selectPrimaryColor,
    selectSecondaryColor,
    selectCurrentShapeType,
    selectFieldLengthMeters,
    selectFieldWidthMeters,
    selectImportError,
    selectSelectedId,
    selectWaypointCount,
    selectBackgroundImages,
} from '../store/selectors';
import { Trash2, Download, Upload, AlertTriangle, Spline, Waypoints, X, ImagePlus, Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import toast from 'react-hot-toast';
import { LanguageSwitcher } from './languageSwitcher';
import { EXPORT_FILENAME } from '../constants/canvasDefaults';
import { AFrameIcon, DogWalkIcon, JumpIcon, LongJumpIcon, OxerIcon, SemiWeavePolsIcon, SeesawIcon, TireIcon, TunnelIcon, WallIcon, WeavePolsIcon } from './obstacleIcons';
import { CollapsibleSection } from './collapsibleSection';
import { loadImageSize } from '../services/backgroundImages';
import type { BackgroundImage } from '../types/backgroundImageTypes';
import type { ObstacleType, ToolSelection } from '../types/obstacleTypes';

/** Props of {@link FieldNumberInput} (US-037). */
interface FieldNumberInputProps {
    /** Input id, shared by the label and the aria-label. */
    id: string;
    /** Visible label text (also used as the accessible name). */
    label: string;
    /** Committed value from the store. */
    value: number;
    /** Called on blur / Enter with the sanitized new value. */
    onCommit: (value: number) => void;
}

/**
 * Number input that only commits on blur or Enter (US-037): the user can
 * clear the field and type a new dimension without the field resizing on
 * every keystroke. On commit, an invalid value falls back to its integer
 * part, then to the previous value when still invalid (empty, NaN or < 1).
 */
const FieldNumberInput: React.FC<FieldNumberInputProps> = ({ id, label, value, onCommit }) => {
    // Local draft: the store is only updated when the editing ends.
    const [draft, setDraft] = useState(String(value));

    // Re-sync the draft when the committed value changes externally
    // (import, reset…).
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- local draft sync with the committed store value
        setDraft(String(value));
    }, [value]);

    const commit = (): void => {
        const parsed = Number(draft);
        const truncated = Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
        const next = Number.isFinite(truncated) && truncated >= 1 ? truncated : value;
        onCommit(next);
        setDraft(String(next));
    };

    return (
        <div className="flex items-center gap-3 bg-slate-700 p-2 rounded-lg border border-slate-600">
            <label htmlFor={id} className="flex-1 text-sm text-slate-300">
                {label}
            </label>
            <input
                type="number"
                id={id}
                min={1}
                step={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                    // Enter behaves like blur (US-037). The commit is also
                    // done here synchronously (it is idempotent: the later
                    // blur re-commits the same value) because jsdom fires
                    // blur events asynchronously.
                    if (e.key === 'Enter') {
                        commit();
                        e.currentTarget.blur();
                    }
                }}
                aria-label={label}
                className="w-20 p-1.5 rounded bg-slate-800 border border-slate-600 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            />
        </div>
    );
};

interface SidebarProps {
    /** When provided, a close button is rendered in the header (overlay
     * layouts on tablet / mobile, US-026). Absent on desktop. */
    onClose?: () => void;
    /** Section opened initially (used when the overlay is opened from a
     * tablet rail icon, US-026). Defaults to 'tools'. */
    initialOpenSection?: string | null;
}

/**
 * Accordion side panel (US-028): collapsible sections (only one
 * open at a time, tool selection open by default) grouping the
 * tool and color choice, selection actions (deletion), language
 * choice, course import/export and an accessible alert on import error.
 * Responsive (US-026): rendered statically on desktop, or inside an
 * overlay panel / dropdown when `onClose` is provided.
 */
export const Sidebar: React.FC<SidebarProps> = ({ onClose, initialOpenSection = 'tools' }) => {
    const { t } = useTranslation();

    // Atomic selectors: each field is subscribed individually
    // Global obstacle colors (US-036): two independent inputs; changing a
    // color re-renders every placed obstacle (the components read the store).
    const primaryColor = useDrawingStore(selectPrimaryColor);
    const setPrimaryColor = useDrawingStore((state) => state.setPrimaryColor);
    const secondaryColor = useDrawingStore(selectSecondaryColor);
    const setSecondaryColor = useDrawingStore((state) => state.setSecondaryColor);
    const currentShapeType = useDrawingStore(selectCurrentShapeType);
    const setCurrentShapeType = useDrawingStore((state) => state.setCurrentShapeType);
    const selectedId = useDrawingStore(selectSelectedId);
    // Field dimensions and grid cell size (US-033), in meters.
    const fieldWidthMeters = useDrawingStore(selectFieldWidthMeters);
    const setFieldWidthMeters = useDrawingStore((state) => state.setFieldWidthMeters);
    const fieldLengthMeters = useDrawingStore(selectFieldLengthMeters);
    const setFieldLengthMeters = useDrawingStore((state) => state.setFieldLengthMeters);
    const cellSizeMeters = useDrawingStore(selectCellSizeMeters);
    const setCellSizeMeters = useDrawingStore((state) => state.setCellSizeMeters);
    const deleteShape = useDrawingStore((state) => state.deleteShape);
    // Numbered waypoints (US-043): count for the delete-all button state.
    const waypointCount = useDrawingStore(selectWaypointCount);
    const deleteAllWaypoints = useDrawingStore((state) => state.deleteAllWaypoints);
    const exportToJson = useDrawingStore((state) => state.exportToJson);
    const importFromJson = useDrawingStore((state) => state.importFromJson);
    const importError = useDrawingStore(selectImportError);
    const clearImportError = useDrawingStore((state) => state.clearImportError);
    // Background images (US-052): import from file or URL, then per-image
    // visibility, opacity and deletion.
    const backgroundImages = useDrawingStore(selectBackgroundImages);
    const addBackgroundImage = useDrawingStore((state) => state.addBackgroundImage);
    const deleteBackgroundImage = useDrawingStore((state) => state.deleteBackgroundImage);
    const toggleBackgroundImageVisibility = useDrawingStore((state) => state.toggleBackgroundImageVisibility);
    const toggleBackgroundImageLock = useDrawingStore((state) => state.toggleBackgroundImageLock);
    const setBackgroundImageOpacity = useDrawingStore((state) => state.setBackgroundImageOpacity);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const [imageUrl, setImageUrl] = useState('');

    // Accordion: only one section open at a time; the tools section is
    // open by default on every load (state intentionally not persisted).
    const [openSection, setOpenSection] = useState<string | null>(initialOpenSection);

    const toggleSection = (id: string): void => {
        setOpenSection((open) => (open === id ? null : id));
    };

    const handleExport = (): void => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(exportToJson());
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", EXPORT_FILENAME);

        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const file = e.target.files?.[0];

        // if no file selected, end here
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event: ProgressEvent<FileReader>): void => {
            const result = event.target?.result;
            if (typeof result === 'string') {
                importFromJson(result);
            }
        };
        reader.readAsText(file);

        // Reset the input so the same file can be imported again
        e.target.value = '';
    };

    /** Arms the requested tool (obstacle or trajectory tool, US-043);
     * clicking the active tool again deselects it. The store deselects the
     * current obstacle as soon as a tool is armed. */
    const armTool = (tool: ToolSelection): void => {
        const arming = currentShapeType !== tool;
        setCurrentShapeType(currentShapeType === tool ? null : tool);
        // US-038: on tablet / mobile, arming a placement tool closes the
        // overlay menu so the user can start placing right away. Disarming
        // (tapping the active tool again) means the user wants to do
        // something else, so the menu stays open; the other sections are
        // not linked to course drawing and never close it.
        if (arming && onClose) onClose();
    };

    const setShapeType = (type: ObstacleType): void => armTool(type);

    /** Imports a source (data URL or http(s) URL) once its natural size is
     * known; errors surface as a translated toast (US-052). */
    const importImageFromSrc = (src: string, name: string): void => {
        loadImageSize(src)
            .then(({ width, height }) => addBackgroundImage(src, name, width, height))
            .catch(() => toast.error(t('sidebar.imageUrlLoadError')));
    };

    /** File input change: every selected image file is read as a data URL
     * and imported once loaded (US-052). */
    const handleImageFiles = (e: React.ChangeEvent<HTMLInputElement>): void => {
        for (const file of Array.from(e.target.files ?? [])) {
            const reader = new FileReader();

            reader.onload = (event: ProgressEvent<FileReader>): void => {
                const result = event.target?.result;

                if (typeof result === 'string') importImageFromSrc(result, file.name);
            };
            reader.onerror = (): void => {
                toast.error(t('sidebar.imageFileLoadError'));
            };
            reader.readAsDataURL(file);
        }

        // Reset the input so the same file can be imported again.
        e.target.value = '';
    };

    /** URL form submit: import the image from the typed URL (US-052). */
    const handleImageUrlSubmit = (e: React.FormEvent): void => {
        e.preventDefault();

        const url = imageUrl.trim();

        if (url === '') return;

        importImageFromSrc(url, url);
        setImageUrl('');
    };

    const toolButtonClass = (type: ToolSelection): string =>
        `flex items-center gap-2 p-3 rounded-lg border text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
        currentShapeType === type ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'}`;

    // Clear import error when component mounts
    useEffect(() => {
        return () => {
            clearImportError();
        };
    }, [clearImportError]);

    return (
        <aside
            className="w-80 h-full bg-slate-800 border-r border-slate-700 p-6 flex flex-col select-none z-10"
            aria-label={t('sidebar.ariaLabel')}
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <h1 className="text-xl font-bold text-white mb-1">{t('app.title')}</h1>
                    <p className="text-sm text-slate-400">{t('app.subtitle')}</p>
                </div>
                {/* Overlay layouts (tablet / mobile, US-026): a close button
                    returns to the drawing. Desktop keeps no close button. */}
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('sidebar.closeMenuAria')}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                )}
            </div>

            {/* Scrollable content area (US-046): the header stays fixed and
                the sections scroll inside the remaining height, so every
                tool stays reachable when the sidebar content is taller
                than the screen (desktop and tablet overlay layouts). */}
            <div className="flex-1 min-h-0 overflow-y-auto">

            {/* Import error display: the store holds a structured i18n code
                (schema/service produce codes, A5 review), translated here in
                the current language; the detailed validation issues stay
                available in a collapsed <details> list. */}
            {importError && (
                <div
                    role="alert"
                    aria-live="assertive"
                    className="flex items-start gap-2 p-3 bg-red-900/30 border border-red-600 rounded-lg"
                >
                    <AlertTriangle size={16} aria-hidden="true" className="text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-sm text-red-300 font-medium">{t('sidebar.importError')}</p>
                        <p className="text-xs text-red-400/80">{t(importError.code)}</p>
                        {importError.issues && importError.issues.length > 0 && (
                            <details className="mt-1">
                                <summary className="text-xs text-red-300 cursor-pointer hover:text-red-200">
                                    {t('import.detailsSummary', { count: importError.issues.length })}
                                </summary>
                                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                                    {importError.issues.map((issue, index) => (
                                        <li key={`${issue.path}-${index}`} className="text-xs text-red-400/80 break-all">
                                            {issue.path}: {t(issue.code)}
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}
                    </div>
                    <button
                        onClick={clearImportError}
                        aria-label={t('sidebar.dismissAria')}
                        className="text-xs text-red-300 hover:text-red-200 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                    >
                        {t('sidebar.dismiss')}
                    </button>
                </div>
            )}

            {/* Sections accordéon : une seule ouverte à la fois */}
            <div className="flex flex-col divide-y divide-slate-700">

                {/*obstacle selector*/}
                <CollapsibleSection
                    id="tools"
                    label={t('sidebar.toolsGroup')}
                    title={t('sidebar.toolsTitle')}
                    isOpen={openSection === 'tools'}
                    onToggle={() => toggleSection('tools')}
                >
                    <div role="group" aria-label={t('sidebar.toolsGroup')} className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setShapeType('jump')}
                            aria-pressed={currentShapeType === 'jump'}
                            className={toolButtonClass('jump')}
                        >
                            <JumpIcon /> {t('sidebar.jump')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('oxer')}
                            aria-pressed={currentShapeType === 'oxer'}
                            className={toolButtonClass('oxer')}
                        >
                            <OxerIcon /> {t('sidebar.oxer')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('longJump')}
                            aria-pressed={currentShapeType === 'longJump'}
                            className={toolButtonClass('longJump')}
                        >
                            <LongJumpIcon /> {t('sidebar.longJump')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('tire')}
                            aria-pressed={currentShapeType === 'tire'}
                            className={toolButtonClass('tire')}
                        >
                            <TireIcon /> {t('sidebar.tire')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('wall')}
                            aria-pressed={currentShapeType === 'wall'}
                            className={toolButtonClass('wall')}
                        >
                            <WallIcon /> {t('sidebar.wall')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('seesaw')}
                            aria-pressed={currentShapeType === 'seesaw'}
                            className={toolButtonClass('seesaw')}
                        >
                            <SeesawIcon /> {t('sidebar.seesaw')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('dogWalk')}
                            aria-pressed={currentShapeType === 'dogWalk'}
                            className={toolButtonClass('dogWalk')}
                        >
                            <DogWalkIcon /> {t('sidebar.dogWalk')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('aFrame')}
                            aria-pressed={currentShapeType === 'aFrame'}
                            className={toolButtonClass('aFrame')}
                        >
                            <AFrameIcon /> {t('sidebar.aFrame')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('weavePols')}
                            aria-pressed={currentShapeType === 'weavePols'}
                            className={toolButtonClass('weavePols')}
                        >
                            <WeavePolsIcon /> {t('sidebar.weavePols')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShapeType('semiWeavePols')}
                            aria-pressed={currentShapeType === 'semiWeavePols'}
                            className={toolButtonClass('semiWeavePols')}
                        >
                            <SemiWeavePolsIcon /> {t('sidebar.semiWeavePols')}
                        </button>
                        {/* One dedicated button per tunnel length (US-020),
                            consistent with the rest of the tool grid. */}
                        {(['tunnel6m', 'tunnel5m', 'tunnel4m', 'tunnel3m'] as ObstacleType[]).map((type) => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => setShapeType(type)}
                                aria-pressed={currentShapeType === type}
                                className={toolButtonClass(type)}
                            >
                                <TunnelIcon /> {t(`sidebar.${type}`)}
                            </button>
                        ))}
                    </div>

                    {/* Trajectory tools (US-043): number placement (add and
                        move the numbers) and trajectory adjustment (shows
                        the anchor nodes and lets the user drag the Bezier
                        control points), plus the delete-all-numbers button. */}
                    <div role="group" aria-label={t('sidebar.trajectoryGroup')} className="mt-2 flex flex-col gap-2">
                        <button
                            type="button"
                            onClick={() => armTool('waypoint')}
                            aria-pressed={currentShapeType === 'waypoint'}
                            className={toolButtonClass('waypoint')}
                        >
                            <Waypoints size={18} aria-hidden="true" /> {t('sidebar.waypointTool')}
                        </button>
                        <button
                            type="button"
                            onClick={() => armTool('trajectory')}
                            aria-pressed={currentShapeType === 'trajectory'}
                            className={toolButtonClass('trajectory')}
                        >
                            <Spline size={18} aria-hidden="true" /> {t('sidebar.trajectoryTool')}
                        </button>
                        <button
                            type="button"
                            onClick={deleteAllWaypoints}
                            disabled={waypointCount === 0}
                            aria-label={t('sidebar.deleteAllWaypointsAria')}
                            className="flex items-center justify-center gap-2 p-2.5 rounded-lg border border-slate-600 bg-slate-700 text-sm font-medium text-slate-300 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                        >
                            <Trash2 size={16} aria-hidden="true" /> {t('sidebar.deleteAllWaypoints')}
                        </button>
                    </div>
                </CollapsibleSection>

                {/*field dimensions (US-033): the field is the physical ring,
                   freely resizable, drawn as a rectangle around the grid*/}
                <CollapsibleSection
                    id="field"
                    label={t('sidebar.fieldGroup')}
                    title={t('sidebar.fieldTitle')}
                    isOpen={openSection === 'field'}
                    onToggle={() => toggleSection('field')}
                >
                    <div role="group" aria-label={t('sidebar.fieldGroup')} className="flex flex-col gap-2">
                        {/* US-037: the field only updates when the editing
                            ends (blur or Enter), not on each keystroke. */}
                        <FieldNumberInput
                            id="field-width"
                            label={t('sidebar.fieldWidthLabel')}
                            value={fieldWidthMeters}
                            onCommit={setFieldWidthMeters}
                        />
                        <FieldNumberInput
                            id="field-length"
                            label={t('sidebar.fieldLengthLabel')}
                            value={fieldLengthMeters}
                            onCommit={setFieldLengthMeters}
                        />
                        <FieldNumberInput
                            id="cell-size"
                            label={t('sidebar.cellSizeLabel')}
                            value={cellSizeMeters}
                            onCommit={setCellSizeMeters}
                        />
                    </div>
                </CollapsibleSection>

                {/*color selector*/}
                <CollapsibleSection
                    id="color"
                    label={t('sidebar.colorGroup')}
                    title={t('sidebar.colorTitle')}
                    isOpen={openSection === 'color'}
                    onToggle={() => toggleSection('color')}
                >
                    <div role="group" aria-label={t('sidebar.colorGroup')} className="flex flex-col gap-2">
                        {/* US-036: the old single test picker is replaced by
                            two independent, labeled color inputs; both apply
                            globally (already-placed obstacles included) and
                            persist in localStorage. */}
                        <div className="flex items-center gap-3 bg-slate-700 p-2 rounded-lg border border-slate-600">
                            <label htmlFor="primary-color" className="flex-1 text-sm text-slate-300">
                                {t('sidebar.primaryColorLabel')}
                            </label>
                            <input
                                type="color"
                                id="primary-color"
                                value={primaryColor}
                                onChange={(e) => setPrimaryColor(e.target.value)}
                                aria-label={t('sidebar.primaryColorLabel')}
                                className="w-10 h-10 rounded cursor-pointer bg-transparent border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                            />
                            <span className="font-mono text-sm uppercase text-slate-300">{primaryColor}</span>
                        </div>
                        <div className="flex items-center gap-3 bg-slate-700 p-2 rounded-lg border border-slate-600">
                            <label htmlFor="secondary-color" className="flex-1 text-sm text-slate-300">
                                {t('sidebar.secondaryColorLabel')}
                            </label>
                            <input
                                type="color"
                                id="secondary-color"
                                value={secondaryColor}
                                onChange={(e) => setSecondaryColor(e.target.value)}
                                aria-label={t('sidebar.secondaryColorLabel')}
                                className="w-10 h-10 rounded cursor-pointer bg-transparent border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                            />
                            <span className="font-mono text-sm uppercase text-slate-300">{secondaryColor}</span>
                        </div>
                    </div>
                </CollapsibleSection>

                {/*background images (US-052)*/}
                <CollapsibleSection
                    id="images"
                    label={t('sidebar.imagesGroup')}
                    title={t('sidebar.imagesTitle')}
                    isOpen={openSection === 'images'}
                    onToggle={() => toggleSection('images')}
                >
                    <div role="group" aria-label={t('sidebar.imagesGroup')} className="flex flex-col gap-2">
                        {/* Import controls: local files (hidden input) or URL. */}
                        <div className="grid grid-cols-1 gap-2">
                            <button
                                type="button"
                                onClick={() => imageInputRef.current?.click()}
                                className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white p-2.5 rounded-lg text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                            >
                                <ImagePlus size={16} aria-hidden="true" /> {t('sidebar.importImage')}
                            </button>
                            <input
                                type="file"
                                ref={imageInputRef}
                                onChange={handleImageFiles}
                                accept="image/*"
                                multiple
                                aria-label={t('sidebar.importImageAria')}
                                className="hidden"
                            />
                            <form onSubmit={handleImageUrlSubmit} className="flex items-center gap-2">
                                <input
                                    type="url"
                                    value={imageUrl}
                                    onChange={(e) => setImageUrl(e.target.value)}
                                    placeholder={t('sidebar.imageUrlPlaceholder')}
                                    aria-label={t('sidebar.imageUrlLabel')}
                                    className="flex-1 min-w-0 bg-slate-900 border border-slate-600 rounded-lg p-2 text-sm text-slate-200 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                                />
                                <button
                                    type="submit"
                                    className="bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white p-2 rounded-lg text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                                >
                                    {t('sidebar.addImageUrl')}
                                </button>
                            </form>
                        </div>
                        {/* Per-image controls: visibility, opacity, deletion. */}
                        <ul className="flex flex-col gap-2">
                            {backgroundImages.map((image: BackgroundImage) => (
                                <li
                                    key={image.id}
                                    className="flex flex-col gap-1.5 bg-slate-700 p-2 rounded-lg border border-slate-600"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="flex-1 min-w-0 text-xs text-slate-300 truncate" title={image.name}>
                                            {image.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => toggleBackgroundImageVisibility(image.id)}
                                            aria-label={t(image.visible ? 'sidebar.hideImageAria' : 'sidebar.showImageAria', { name: image.name })}
                                            aria-pressed={image.visible}
                                            className="p-1 text-slate-300 hover:text-white hover:bg-slate-600 rounded transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                                        >
                                            {image.visible ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleBackgroundImageLock(image.id)}
                                            aria-label={t(image.locked ? 'sidebar.unlockImageAria' : 'sidebar.lockImageAria', { name: image.name })}
                                            aria-pressed={image.locked}
                                            className="p-1 text-slate-300 hover:text-white hover:bg-slate-600 rounded transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                                        >
                                            {image.locked ? <Lock size={16} aria-hidden="true" /> : <LockOpen size={16} aria-hidden="true" />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => deleteBackgroundImage(image.id)}
                                            aria-label={t('sidebar.deleteImageAria', { name: image.name })}
                                            className="p-1 text-red-300 hover:text-white hover:bg-red-600 rounded transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                                        >
                                            <Trash2 size={16} aria-hidden="true" />
                                        </button>
                                    </div>
                                    <label className="flex items-center gap-2">
                                        <span className="text-xs text-slate-400">{t('sidebar.imageOpacityLabel')}</span>
                                        <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            value={Math.round(image.opacity * 100)}
                                            onChange={(e) => setBackgroundImageOpacity(image.id, Number(e.target.value) / 100)}
                                            aria-label={t('sidebar.imageOpacityAria', { name: image.name })}
                                            className="flex-1 accent-sky-400"
                                        />
                                        <span className="text-xs text-slate-400 tabular-nums w-8 text-right">
                                            {Math.round(image.opacity * 100)}%
                                        </span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </div>
                </CollapsibleSection>

                {/*language switcher*/}
                <CollapsibleSection
                    id="language"
                    label={t('language.groupLabel')}
                    title={t('sidebar.languageTitle')}
                    isOpen={openSection === 'language'}
                    onToggle={() => toggleSection('language')}
                >
                    <LanguageSwitcher />
                </CollapsibleSection>
            </div>

            {/*obstacle actions : visible dès qu'un obstacle est sélectionné,
               pour garder le bouton de suppression accessible sans manœuvre*/}
            {selectedId && (
                <div className="flex flex-col gap-2 mt-4 p-4 bg-slate-900/50 rounded-lg border border-red-900/30">
                    <span className="text-xs font-semibold text-red-400 uppercase tracking-wider" aria-hidden="true">{t('sidebar.selectedTitle')}</span>
                    <button
                        type="button"
                        onClick={() => {
                            deleteShape(selectedId);
                        }}
                        aria-label={t('sidebar.deleteAria')}
                        className="flex items-center justify-center gap-2 w-full bg-red-600/20 hover:bg-red-600 text-red-200 hover:text-white p-2.5 rounded-lg border border-red-500/30 transition text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                    >
                        <Trash2 size={16} aria-hidden="true" /> {t('sidebar.delete')}
                    </button>
                </div>
            )}

            {/*import/export section*/}
            <div className="mt-auto flex flex-col border-t border-slate-700 pt-2">
                <CollapsibleSection
                    id="importExport"
                    label={t('sidebar.importExportGroup')}
                    title={t('sidebar.importExportTitle')}
                    isOpen={openSection === 'importExport'}
                    onToggle={() => toggleSection('importExport')}
                >
                    <div role="group" aria-label={t('sidebar.importExportGroup')} className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={handleExport}
                            className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white p-2.5 rounded-lg text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                        >
                            <Download size={16} aria-hidden="true" /> {t('sidebar.export')}
                        </button>
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white p-2.5 rounded-lg text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                        >
                            <Upload size={16} aria-hidden="true" /> {t('sidebar.import')}
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleImport}
                            accept=".json"
                            aria-label={t('sidebar.fileAria')}
                            className="hidden"
                        />
                    </div>
                </CollapsibleSection>
            </div>
            </div>
        </aside>
    )
};
