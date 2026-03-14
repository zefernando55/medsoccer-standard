'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Stage, Layer, Rect, Circle, Text, Image as KonvaImage, Line, Arrow, Arc, Transformer } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import { ASSETS, BoardElement, DraggableItemType } from './types';
import {
    Plus, Trash2, Search, Check, User, Dumbbell, Tractor,
    Calendar, Clock, Target as TargetIcon, Target, Box, Activity, Eye, X, Users,
    Link, Bell, Info, ChevronDown, Weight, ChevronUp, FileText, Printer, TrendingUp, Zap, Flame, Heart,
    Link as LinkIcon, Image as ImageIcon, Copy, PenTool, MousePointer2, Move, ArrowRight, Undo2, Trash, Save, Upload, Type
} from 'lucide-react'
;

interface TacticalBoardProps {
    initialData?: string; // JSON string
    onSave: (dataStr: string, imageBase64: string) => void;
    onClose: () => void;
}

const FIELD_COLOR = '#4CAF50';
const FIELD_STROKE = '#FFFFFF';

const CustomBgRenderer = ({ src }: { src: string }) => {
    const [img] = useImage(src);
    if (!img) return null;
    return <KonvaImage image={img} width={800} height={500} />;
};

const URLImage = ({ src, x, y, id, draggable, isSelected, onSelect, onDragEnd, scaleX = 1, scaleY = 1, rotation = 0, onTransformEnd }: any) => {
    const [img] = useImage(src);

    let w = 36;
    let h = 36;
    if (img) {
        if (img.width > img.height) {
            w = 36;
            h = 36 * (img.height / img.width);
        } else {
            h = 36;
            w = 36 * (img.width / img.height);
        }
    }

    return (
        <KonvaImage
            id={id}
            image={img}
            x={x}
            y={y}
            width={w}
            height={h}
            scaleX={scaleX}
            scaleY={scaleY}
            rotation={rotation}
            offsetX={w / 2}
            offsetY={h / 2}
            draggable={draggable}
            onClick={onSelect}
            onTap={onSelect}
            onDragEnd={onDragEnd}
            onTransformEnd={onTransformEnd}
            shadowColor={isSelected ? 'yellow' : 'transparent'}
            shadowBlur={isSelected ? 10 : 0}
            shadowOpacity={isSelected ? 0.6 : 0}
            shadowOffset={{ x: 2, y: 2 }}
        />
    );
};

export default function TacticalBoard({ initialData, onSave, onClose }: TacticalBoardProps) {
    const stageRef = useRef<any>(null);
    const trRef = useRef<any>(null);
    const bgFileInputRef = useRef<HTMLInputElement>(null);
    const assetFileInputRef = useRef<HTMLInputElement>(null);

    const [elements, setElements] = useState<BoardElement[]>([]);
    const [history, setHistory] = useState<BoardElement[][]>([]);
    const [customAssets, setCustomAssets] = useState<{ id: string, src: string }[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [drawingMode, setDrawingMode] = useState<'move' | 'arrow' | 'dashed' | 'arrow_straight' | 'dashed_straight' | 'text'>('move');
    const [selectedColor, setSelectedColor] = useState('#FFFFFF');

    const [fieldBackground, setFieldBackground] = useState<string>('full');

    // Drawing state
    const isDrawing = useRef(false);
    const [currentLine, setCurrentLine] = useState<number[]>([]);

    useEffect(() => {
        let initialCustomAssets: any[] = [];
        const savedAssets = localStorage.getItem('tactical_custom_assets');
        if (savedAssets) {
            try { initialCustomAssets = JSON.parse(savedAssets); } catch (e) { }
        }

        if (initialData) {
            try {
                const parsed = JSON.parse(initialData);
                if (Array.isArray(parsed)) {
                    setElements(parsed);
                    setCustomAssets(initialCustomAssets);
                } else if (parsed && typeof parsed === 'object') {
                    if (parsed.elements) setElements(parsed.elements);
                    if (parsed.background) setFieldBackground(parsed.background);

                    if (parsed.customAssets) {
                        const mergedAssetsMap = new Map();
                        initialCustomAssets.forEach(a => mergedAssetsMap.set(a.id, a));
                        parsed.customAssets.forEach((a: any) => mergedAssetsMap.set(a.id, a));
                        setCustomAssets(Array.from(mergedAssetsMap.values()));
                    } else {
                        setCustomAssets(initialCustomAssets);
                    }
                }
            } catch (e) {
                console.error('Failed to parse initial tactical data', e);
                setCustomAssets(initialCustomAssets);
            }
        } else {
            setCustomAssets(initialCustomAssets);
        }
    }, [initialData]);

    useEffect(() => {
        if (selectedId && trRef.current && drawingMode === 'move') {
            const el = elements.find(e => e.id === selectedId);
            if (el && !el.type.startsWith('player') && el.type !== 'line' && el.type !== 'arrow') {
                const node = stageRef.current.findOne('#' + selectedId);
                if (node) {
                    trRef.current.nodes([node]);
                    trRef.current.getLayer().batchDraw();
                } else {
                    trRef.current.nodes([]);
                }
            } else {
                trRef.current.nodes([]);
            }
        } else if (trRef.current) {
            trRef.current.nodes([]);
        }
    }, [selectedId, elements, drawingMode]);

    const handleDragStart = (e: React.DragEvent, type: DraggableItemType) => {
        e.dataTransfer.setData('type', type);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        stageRef.current.setPointersPositions(e);
        const pos = stageRef.current.getPointerPosition();
        const type = e.dataTransfer.getData('type') as string;

        if (pos && type) {
            if (type.startsWith('custom:')) {
                const customId = type.split(':')[1];
                const src = customAssets.find(c => c.id === customId)?.src;
                if (!src) return;
                const newEl: BoardElement = {
                    id: uuidv4(),
                    type: 'custom',
                    x: pos.x,
                    y: pos.y,
                    text: src // Use text to store the image src
                };
                setElements([...elements, newEl]);
            } else {
                const nextPlayerNum = elements.filter(el => el.type === type).length + 1;
                const newEl: BoardElement = {
                    id: uuidv4(),
                    type: type as DraggableItemType,
                    x: pos.x,
                    y: pos.y,
                    text: type.startsWith('player') ? String(nextPlayerNum) : undefined
                };
                setElements([...elements, newEl]);
            }
        }
    };

    const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFieldBackground(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleAssetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const newAsset = { id: uuidv4(), src: reader.result as string };
                const updatedAssets = [...customAssets, newAsset];
                setCustomAssets(updatedAssets);

                if (window.confirm("¿Quieres guardar este material personalizado en tu navegador para usarlo en otras sesiones o ejercicios futuros?")) {
                    localStorage.setItem('tactical_custom_assets', JSON.stringify(updatedAssets));
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleStageMouseDown = (e: any) => {
        // Deselect if clicking on empty stage or background layer elements
        let isBg = e.target === e.target.getStage();
        let node = e.target;
        while (node && !isBg) {
            if (node.name() === 'bgLayer') {
                isBg = true;
            }
            node = node.parent;
        }

        if (isBg) {
            setSelectedId(null);
            if (trRef.current) {
                trRef.current.nodes([]);
            }
        }

        if (drawingMode === 'text') {
            const pos = e.target.getStage().getPointerPosition();
            const txt = window.prompt("Introduce el texto:");
            if (txt) {
                const newEl: BoardElement = {
                    id: uuidv4(),
                    type: 'text',
                    x: pos.x,
                    y: pos.y,
                    text: txt,
                    color: selectedColor
                };
                setHistory([...history, elements]);
                setElements([...elements, newEl]);
                setDrawingMode('move');
                setSelectedId(newEl.id);
            }
            return;
        }

        if (drawingMode !== 'move') {
            isDrawing.current = true;
            const pos = e.target.getStage().getPointerPosition();
            setCurrentLine([pos.x, pos.y]);
        }
    };

    const handleStageMouseMove = (e: any) => {
        if (!isDrawing.current || drawingMode === 'move') return;

        const stage = e.target.getStage();
        const point = stage.getPointerPosition();
        
        if (drawingMode === 'arrow_straight' || drawingMode === 'dashed_straight') {
            setCurrentLine([currentLine[0], currentLine[1], point.x, point.y]);
        } else {
            setCurrentLine(prev => [...prev, point.x, point.y]);
        }
    };

    const handleStageMouseUp = () => {
        if (isDrawing.current && currentLine.length >= 4) {
            const newEl: BoardElement = {
                id: uuidv4(),
                type: (drawingMode === 'dashed' || drawingMode === 'dashed_straight') ? 'line' : 'arrow',
                x: 0,
                y: 0,
                points: currentLine,
                color: selectedColor
            };
            setHistory([...history, elements]);
            setElements([...elements, newEl]);
        }
        isDrawing.current = false;
        setCurrentLine([]);
    };

    const handleColorChange = (color: string) => {
        setSelectedColor(color);
        if (selectedId) {
            setElements(els => els.map(el => el.id === selectedId ? { ...el, color } : el));
        }
    };

    const undo = useCallback(() => {
        if (history.length > 0) {
            const prev = history[history.length - 1];
            setElements(prev);
            setHistory(history.slice(0, -1));
            setSelectedId(null);
        }
    }, [history]);

    const deleteSelected = useCallback(() => {
        if (selectedId) {
            setHistory([...history, elements]);
            setElements(els => els.filter(el => el.id !== selectedId));
            setSelectedId(null);
        }
    }, [selectedId, elements, history]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Backspace' || e.key === 'Delete') {
                deleteSelected();
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                undo();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [deleteSelected, undo]);

    const saveBoard = () => {
        if (!stageRef.current) return;
        setSelectedId(null); // Clear selection rings before export
        setTimeout(() => {
            const dataStr = JSON.stringify({ background: fieldBackground, elements, customAssets });
            const dataUri = stageRef.current.toDataURL({ pixelRatio: 2 });
            onSave(dataStr, dataUri);
        }, 100);
    };

    return (
        <div className="flex w-full h-full bg-slate-900 text-white overflow-hidden">
            {/* Hidden inputs */}
            <input type="file" accept="image/*" ref={bgFileInputRef} className="hidden" onChange={handleBgUpload} />
            <input type="file" accept="image/*" ref={assetFileInputRef} className="hidden" onChange={handleAssetUpload} />

            {/* Sidebar */}
            <div className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col z-10">
                <div className="p-4 border-b border-slate-700 font-bold flex justify-between items-center">
                    <span>Herramientas</span>
                    <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded"><X size={18} /></button>
                </div>

                <div className="p-4 space-y-6 overflow-y-auto">
                    {/* Players */}
                    <div>
                        <h3 className="text-xs uppercase text-slate-400 font-bold mb-3">Jugadores</h3>
                        <div className="flex gap-4 mb-2">
                            <div className="w-10 h-10 rounded-full bg-red-500 border-2 border-white flex items-center justify-center cursor-grab shadow-lg" draggable onDragStart={(e) => handleDragStart(e, 'player_red')}></div>
                            <div className="w-10 h-10 rounded-full bg-blue-500 border-2 border-white flex items-center justify-center cursor-grab shadow-lg" draggable onDragStart={(e) => handleDragStart(e, 'player_blue')}></div>
                            <div className="w-10 h-10 rounded-full bg-yellow-400 border-2 border-white flex items-center justify-center cursor-grab shadow-lg" draggable onDragStart={(e) => handleDragStart(e, 'player_yellow')}></div>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight">Haz clic en el número de un jugador en la pizarra para editarlo.</p>
                    </div>

                    {/* Balls */}
                    <div>
                        <h3 className="text-[10px] uppercase text-slate-500 font-bold mb-2">Balones</h3>
                        <div className="flex gap-2 flex-wrap">
                            <div className="p-2 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 w-12 h-12" draggable onDragStart={(e) => handleDragStart(e, 'ball_soccer')} title="Balón Fútbol"><img src={ASSETS.ball_soccer} className="w-6 h-6" alt="Fútbol" /></div>
                            <div className="p-2 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 w-12 h-12" draggable onDragStart={(e) => handleDragStart(e, 'ball_tennis')} title="Pelota Tenis"><img src={ASSETS.ball_tennis} className="w-6 h-6" alt="Tenis" /></div>
                            <div className="p-2 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 w-12 h-12" draggable onDragStart={(e) => handleDragStart(e, 'ball_volley')} title="Balón Voley"><img src={ASSETS.ball_volley} className="w-6 h-6" alt="Voley" /></div>
                        </div>
                    </div>

                    {/* Equipment */}
                    <div>
                        <h3 className="text-[10px] uppercase text-slate-500 font-bold mb-2">Conos y Aros</h3>
                        <div className="grid grid-cols-4 gap-2">
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'cone_tall')} title="Cono Alto"><img src={ASSETS.cone_tall} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'cone_dome_blue')} title="Seta Azul"><img src={ASSETS.cone_dome_blue} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'cone_dome_red')} title="Seta Roja"><img src={ASSETS.cone_dome_red} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'cone_dome_yellow')} title="Seta Amarilla"><img src={ASSETS.cone_dome_yellow} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'pica')} title="Pica"><img src={ASSETS.pica} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'ring_blue')} title="Aro Azul"><img src={ASSETS.ring_blue} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'ring_red')} title="Aro Rojo"><img src={ASSETS.ring_red} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'ring_yellow')} title="Aro Amarillo"><img src={ASSETS.ring_yellow} className="w-full h-full object-contain" /></div>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-[10px] uppercase text-slate-500 font-bold mb-2">Gimnasio y Físico</h3>
                        <div className="grid grid-cols-4 gap-2">
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'hurdle')} title="Valla"><img src={ASSETS.hurdle} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'mannequin')} title="Maniquí"><img src={ASSETS.mannequin} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'ladder')} title="Escalera de Agilidad"><img src={ASSETS.ladder} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'mat')} title="Colchoneta"><img src={ASSETS.mat} className="w-full h-full object-contain" /></div>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-[10px] uppercase text-slate-500 font-bold mb-2">Porterías</h3>
                        <div className="grid grid-cols-4 gap-2">
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'goal_mini')} title="Mini Portería"><img src={ASSETS.goal_mini} className="w-full h-full object-contain" /></div>
                            <div className="p-1.5 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 aspect-square" draggable onDragStart={(e) => handleDragStart(e, 'goal')} title="Portería"><img src={ASSETS.goal} className="w-full h-full object-contain" /></div>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-[10px] uppercase text-slate-500 font-bold mb-2 flex justify-between items-center">
                            Propios
                            <button type="button" onClick={() => assetFileInputRef.current?.click()} className="text-blue-400 hover:text-blue-300" title="Añadir Imagen">
                                <Upload size={14} />
                            </button>
                        </h3>
                        <p className="text-[9px] text-slate-500 mb-2 leading-tight">Usa PNG o SVG transparente (max 500kb)</p>
                        <div className="flex gap-2 flex-wrap">
                            {customAssets.map(asset => (
                                <div key={asset.id} className="p-1 bg-slate-700/50 rounded cursor-grab flex items-center justify-center hover:bg-slate-600 w-12 h-12 relative group" draggable onDragStart={(e) => handleDragStart(e as any, `custom:${asset.id}` as any)} title="Material Personalizado">
                                    <button
                                        type="button"
                                        className="absolute -top-1 -right-1 bg-red-600 rounded-full p-0.5 opacity-0 group-hover:opacity-100 hidden group-hover:block"
                                        onClick={() => setCustomAssets(customAssets.filter(a => a.id !== asset.id))}
                                    >
                                        <X size={10} />
                                    </button>
                                    <img src={asset.src} className="max-w-full max-h-full object-contain" alt="Custom" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Board Area */}
            <div className="flex-1 flex flex-col relative"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
            >
                {/* Toolbar */}
                <div className="min-h-14 py-2 bg-slate-800 border-b border-slate-700 flex flex-wrap items-center px-4 justify-between sticky top-0 z-10 w-full shadow-md gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 group">
                            <select
                                value={['full', 'half', 'plain'].includes(fieldBackground) ? fieldBackground : 'custom'}
                                onChange={(e) => {
                                    if (e.target.value !== 'custom') {
                                        setFieldBackground(e.target.value);
                                    }
                                }}
                                className="bg-slate-700 text-sm text-white rounded p-2 border-none outline-none font-bold cursor-pointer max-w-[140px] md:max-w-[160px]"
                            >
                                <option value="full">⚽️ Campo</option>
                                <option value="half">🥅 Medio</option>
                                <option value="plain">🌿 Solo Césped</option>
                                {['full', 'half', 'plain'].includes(fieldBackground) === false && (
                                    <option value="custom">🖼️ Propio</option>
                                )}
                            </select>
                            <button
                                type="button"
                                onClick={() => bgFileInputRef.current?.click()}
                                className="bg-slate-700 hover:bg-slate-600 text-slate-300 p-2 rounded flex items-center justify-center shrink-0"
                                title="Subir Fondo Propio"
                            >
                                <Upload size={18} />
                            </button>
                        </div>
                        
                        {/* Drawing Modes Group */}
                        <div className="flex flex-wrap gap-1 bg-slate-900/50 p-1 rounded-lg">
                            <button
                                type="button"
                                onClick={() => setDrawingMode('move')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'move' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Seleccionar y mover"
                            >
                                <MousePointer2 size={14} /> <span className="hidden sm:inline">Selección</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDrawingMode('arrow')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'arrow' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Dibujo a pulso con flecha"
                            >
                                <ArrowRight size={14} /> <span className="hidden sm:inline">Pase (L)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDrawingMode('arrow_straight')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'arrow_straight' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Flecha recta"
                            >
                                <ArrowRight size={14} className="rotate-[-45deg]" /> <span className="hidden sm:inline">Pase (R)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDrawingMode('dashed')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'dashed' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Desplazamiento a pulso"
                            >
                                <Move size={14} /> <span className="hidden sm:inline">Desp. (L)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDrawingMode('dashed_straight')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'dashed_straight' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Desplazamiento recto"
                            >
                                <Move size={14} className="rotate-[-45deg]" /> <span className="hidden sm:inline">Desp. (R)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDrawingMode('text')}
                                className={`p-2 rounded flex items-center gap-1 text-[10px] md:text-[11px] ${drawingMode === 'text' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                title="Añadir Texto"
                            >
                                <Type size={14} /> <span className="hidden sm:inline">Texto</span>
                            </button>
                        </div>

                        {/* Color Picker Container */}
                        <div className="flex flex-wrap gap-1.5 bg-slate-900/50 p-1.5 rounded-lg items-center">
                            {['#FFFFFF', '#FFEB3B', '#F44336', '#2196F3', '#4CAF50', '#000000'].map(color => (
                                <button
                                    key={color}
                                    type="button"
                                    onClick={() => handleColorChange(color)}
                                    className={`w-4 h-4 md:w-5 md:h-5 rounded-full border-2 transition-transform ${selectedColor === color ? 'border-white scale-110 shadow-lg' : 'border-transparent hover:scale-110'}`}
                                    style={{ backgroundColor: color }}
                                />
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                        <button
                            type="button"
                            onClick={deleteSelected}
                            disabled={!selectedId}
                            className="p-2 rounded bg-red-900/40 text-red-100 hover:bg-red-800/60 disabled:opacity-50 flex items-center gap-1 text-[11px] md:text-sm"
                            title="Borrar Seleccionado (Suprimir)"
                        >
                            <Trash size={16} /> <span className="hidden xs:inline">Borrar</span>
                        </button>
                        <button
                            type="button"
                            onClick={undo}
                            disabled={history.length === 0}
                            className="p-2 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-50 flex items-center gap-1 text-[11px] md:text-sm text-slate-200"
                            title="Deshacer (Ctrl+Z)"
                        >
                            <Undo2 size={16} /> <span className="hidden xs:inline">Deshacer</span>
                        </button>
                        <button
                            type="button"
                            onClick={saveBoard}
                            className="p-2 px-3 md:px-4 rounded bg-blue-600 hover:bg-blue-500 font-bold flex items-center gap-1 text-[11px] md:text-sm text-white shadow-lg shadow-blue-500/20"
                        >
                            <Save size={16} /> <span className="hidden sm:inline">Guardar Diseño</span><span className="sm:hidden">Guardar</span>
                        </button>
                    </div>
                </div>

                {/* Canvas Wrapper */}
                <div className="flex-1 bg-slate-950 flex items-center justify-center p-8 overflow-hidden w-full h-full relative" id="canvas-container">
                    <div className="shadow-2xl shadow-black ring-1 ring-white/10 rounded-lg overflow-hidden relative">
                        <Stage
                            width={800}
                            height={500}
                            ref={stageRef}
                            onMouseDown={handleStageMouseDown}
                            onMouseUp={handleStageMouseUp}
                            onMouseMove={handleStageMouseMove}
                            onTouchStart={handleStageMouseDown}
                            onTouchEnd={handleStageMouseUp}
                            onTouchMove={handleStageMouseMove}
                        >
                            {/* Background Layer (Field) */}
                            <Layer name="bgLayer">
                                <Rect width={800} height={500} fill={FIELD_COLOR} />
                                 {/* Watermark */}
                                <Text text="Medsoccer Pro" x={20} y={470} fill="rgba(255,255,255,0.15)" fontSize={14} fontStyle="bold italic" listening={false} />

                                {fieldBackground === 'full' && (
                                    <>
                                        <Rect x={20} y={20} width={760} height={460} stroke={FIELD_STROKE} strokeWidth={2} />
                                        <Circle x={400} y={250} radius={60} stroke={FIELD_STROKE} strokeWidth={2} />
                                        <Line points={[400, 20, 400, 480]} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Penalty Boxes */}
                                        <Rect x={20} y={100} width={120} height={300} stroke={FIELD_STROKE} strokeWidth={2} />
                                        <Rect x={660} y={100} width={120} height={300} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Goal Areas */}
                                        <Rect x={20} y={180} width={40} height={140} stroke={FIELD_STROKE} strokeWidth={2} />
                                        <Rect x={740} y={180} width={40} height={140} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Goals */}
                                        <Rect x={5} y={200} width={15} height={100} stroke={FIELD_STROKE} strokeWidth={2} />
                                        <Rect x={780} y={200} width={15} height={100} stroke={FIELD_STROKE} strokeWidth={2} />
                                    </>
                                )}
                                {fieldBackground === 'half' && (
                                    <>
                                        <Rect x={20} y={20} width={760} height={460} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Penalty Box */}
                                        <Rect x={180} y={330} width={440} height={150} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Goal Area */}
                                        <Rect x={300} y={420} width={200} height={60} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Penalty Spot */}
                                        <Circle x={400} y={370} radius={4} fill={FIELD_STROKE} />
                                        {/* Goal */}
                                        <Rect x={360} y={480} width={80} height={15} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Penalty Arc */}
                                        <Arc x={400} y={370} innerRadius={80} outerRadius={80} angle={118} rotation={211} stroke={FIELD_STROKE} strokeWidth={2} />
                                        {/* Center Circle (bottom edge) */}
                                        <Arc x={400} y={20} innerRadius={80} outerRadius={80} angle={180} rotation={0} stroke={FIELD_STROKE} strokeWidth={2} />
                                    </>
                                )}
                                {fieldBackground !== 'full' && fieldBackground !== 'half' && fieldBackground !== 'plain' && (
                                    <CustomBgRenderer src={fieldBackground} />
                                )}
                            </Layer>

                            {/* Elements Layer */}
                            <Layer>
                                {/* User Drawn Lines */}
                                {elements.filter(el => el.type === 'line' || el.type === 'arrow').map(el => {
                                    const tension = (el.points && el.points.length <= 4) ? 0 : 0.3;
                                    return el.type === 'arrow' ? (
                                        <Arrow
                                            key={el.id}
                                            points={el.points || []}
                                            stroke={selectedId === el.id ? 'yellow' : (el.color || 'white')}
                                            strokeWidth={3}
                                            fill={selectedId === el.id ? 'yellow' : (el.color || 'white')}
                                            tension={tension}
                                            pointerLength={10}
                                            pointerWidth={10}
                                            onClick={() => setSelectedId(el.id)}
                                            onTap={() => setSelectedId(el.id)}
                                        />
                                    ) : (
                                        <Line
                                            key={el.id}
                                            points={el.points || []}
                                            stroke={selectedId === el.id ? 'yellow' : (el.color || 'rgba(255,255,255,0.8)')}
                                            strokeWidth={3}
                                            dash={[10, 5]}
                                            tension={tension}
                                            onClick={() => setSelectedId(el.id)}
                                            onTap={() => setSelectedId(el.id)}
                                        />
                                    );
                                })}

                                {/* Current drawing line */}
                                {isDrawing.current && currentLine.length > 0 && (drawingMode === 'arrow' || drawingMode === 'arrow_straight') && (
                                    <Arrow points={currentLine} stroke={selectedColor} strokeWidth={3} fill={selectedColor} tension={drawingMode === 'arrow' ? 0.3 : 0} pointerLength={10} pointerWidth={10} />
                                )}
                                {isDrawing.current && currentLine.length > 0 && (drawingMode === 'dashed' || drawingMode === 'dashed_straight') && (
                                    <Line points={currentLine} stroke={selectedColor} strokeWidth={3} dash={[10, 5]} tension={drawingMode === 'dashed' ? 0.3 : 0} />
                                )}

                                {/* Objects & Players */}
                                {elements.filter(el => el.type !== 'line' && el.type !== 'arrow').map(el => {
                                    const isSelected = selectedId === el.id;
                                    if (el.type.startsWith('player')) {
                                        return (
                                            <React.Fragment key={el.id}>
                                                <Circle
                                                    id={el.id}
                                                    x={el.x}
                                                    y={el.y}
                                                    radius={16}
                                                    fill={el.type === 'player_red' ? '#ef4444' : el.type === 'player_blue' ? '#3b82f6' : '#facc15'}
                                                    stroke={isSelected ? '#fbbf24' : '#ffffff'}
                                                    strokeWidth={isSelected ? 4 : 2}
                                                    draggable={drawingMode === 'move'}
                                                    shadowColor="black"
                                                    shadowBlur={5}
                                                    shadowOffset={{ x: 2, y: 2 }}
                                                    shadowOpacity={0.4}
                                                    onClick={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                    onTap={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                    onDblClick={() => {
                                                        const num = window.prompt('Número del Jugador:', el.text);
                                                        if (num !== null) {
                                                            setElements(elements.map(item => item.id === el.id ? { ...item, text: num } : item));
                                                        }
                                                    }}
                                                    onDblTap={() => {
                                                        const num = window.prompt('Número del Jugador:', el.text);
                                                        if (num !== null) {
                                                            setElements(elements.map(item => item.id === el.id ? { ...item, text: num } : item));
                                                        }
                                                    }}
                                                    onDragEnd={(e) => {
                                                        const newEls = elements.map(item => item.id === el.id ? { ...item, x: e.target.x(), y: e.target.y() } : item);
                                                        setElements(newEls);
                                                    }}
                                                />
                                                <Text
                                                    x={el.x - 16}
                                                    y={el.y - 6}
                                                    width={32}
                                                    text={el.text || '#'}
                                                    fontSize={12}
                                                    fontStyle="bold"
                                                    align="center"
                                                    fill={el.type === 'player_yellow' ? 'black' : 'white'}
                                                    listening={false}
                                                />
                                            </React.Fragment>
                                        );
                                    }

                                     if (el.type === 'text') {
                                        return (
                                            <Text
                                                key={el.id}
                                                id={el.id}
                                                x={el.x}
                                                y={el.y}
                                                text={el.text || ''}
                                                fontSize={20}
                                                fill={isSelected ? 'yellow' : (el.color || 'white')}
                                                fontStyle="bold"
                                                draggable={drawingMode === 'move'}
                                                onClick={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                onTap={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                onDblClick={() => {
                                                    const txt = window.prompt("Editar texto:", el.text);
                                                    if (txt !== null) {
                                                        setElements(elements.map(item => item.id === el.id ? { ...item, text: txt } : item));
                                                    }
                                                }}
                                                onDragEnd={(e) => {
                                                    const newEls = elements.map(item => item.id === el.id ? { ...item, x: e.target.x(), y: e.target.y() } : item);
                                                    setElements(newEls);
                                                }}
                                                onTransformEnd={(e: any) => {
                                                    const node = e.target;
                                                    setElements(elements.map(item => item.id === el.id ? {
                                                        ...item,
                                                        x: node.x(),
                                                        y: node.y(),
                                                        scaleX: node.scaleX(),
                                                        scaleY: node.scaleY(),
                                                        rotation: node.rotation()
                                                    } : item));
                                                }}
                                            />
                                        );
                                    }

                                    if (el.type === 'custom' && el.text) {
                                        return (
                                            <URLImage
                                                key={el.id}
                                                id={el.id}
                                                src={el.text}
                                                x={el.x}
                                                y={el.y}
                                                draggable={drawingMode === 'move'}
                                                isSelected={isSelected}
                                                onSelect={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                scaleX={el.scaleX}
                                                scaleY={el.scaleY}
                                                rotation={el.rotation}
                                                onDragEnd={(e: any) => {
                                                    const newEls = elements.map(item => item.id === el.id ? { ...item, x: e.target.x(), y: e.target.y() } : item);
                                                    setElements(newEls);
                                                }}
                                                onTransformEnd={(e: any) => {
                                                    const node = e.target;
                                                    setElements(elements.map(item => item.id === el.id ? {
                                                        ...item,
                                                        x: node.x(),
                                                        y: node.y(),
                                                        scaleX: node.scaleX(),
                                                        scaleY: node.scaleY(),
                                                        rotation: node.rotation()
                                                    } : item));
                                                }}
                                            />
                                        );
                                    }

                                    if (el.type in ASSETS) {
                                        return (
                                            <URLImage
                                                key={el.id}
                                                id={el.id}
                                                src={ASSETS[el.type]}
                                                x={el.x}
                                                y={el.y}
                                                draggable={drawingMode === 'move'}
                                                isSelected={isSelected}
                                                onSelect={() => drawingMode === 'move' && setSelectedId(el.id)}
                                                scaleX={el.scaleX}
                                                scaleY={el.scaleY}
                                                rotation={el.rotation}
                                                onDragEnd={(e: any) => {
                                                    const newEls = elements.map(item => item.id === el.id ? { ...item, x: e.target.x(), y: e.target.y() } : item);
                                                    setElements(newEls);
                                                }}
                                                onTransformEnd={(e: any) => {
                                                    const node = e.target;
                                                    setElements(elements.map(item => item.id === el.id ? {
                                                        ...item,
                                                        x: node.x(),
                                                        y: node.y(),
                                                        scaleX: node.scaleX(),
                                                        scaleY: node.scaleY(),
                                                        rotation: node.rotation()
                                                    } : item));
                                                }}
                                            />
                                        );
                                    }

                                    return null;
                                })}
                                <Transformer ref={trRef} boundBoxFunc={(oldBox, newBox) => newBox} />
                            </Layer>
                        </Stage>
                    </div>
                </div>
            </div>
        </div>
    );
}
