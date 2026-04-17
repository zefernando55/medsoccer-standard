import React, { useRef, useMemo } from 'react'
import { MapPin, Info, Crosshair } from 'lucide-react'
import { APP_ASSETS } from '@/lib/constants'
import { useI18n } from '@/lib/i18n/I18nContext'

interface AnatomySelectorProps {
    selectedZone?: string
    selectedPoint?: string | null // Format: "front|back:x,y"
    onZoneSelect: (zone: string) => void
    onPointSelect: (point: string) => void
    readOnly?: boolean
}

/** 
 * PROFESSIONAL BODY MAP IMAGE SELECTOR
 * Uses the original body_map_full.png for visual excellence.
 */
const AnatomySelector: React.FC<AnatomySelectorProps> = ({
    selectedZone,
    selectedPoint,
    onZoneSelect,
    onPointSelect,
    readOnly = false
}) => {
    const { t } = useI18n()
    const containerRef = useRef<HTMLDivElement>(null)

    // Calculate marker position
    // Format is "view:x,y" where x,y are percentages (0-100) within that view.
    // The image is Front (Left 50%) and Back (Right 50%)
    const pointPos = useMemo(() => {
        if (!selectedPoint || !selectedPoint.includes(':')) return null
        const [view, coords] = selectedPoint.split(':')
        const [x, y] = coords.split(',').map(Number)

        let finalX = x
        if (view === 'front') {
            finalX = x * 0.5 // Front is on the left half
        } else {
            finalX = 50 + (x * 0.5) // Back is on the right half
        }

        return { x: finalX, y }
    }, [selectedPoint])

    const handleImageClick = (e: React.MouseEvent) => {
        if (readOnly || !containerRef.current) return

        const rect = containerRef.current.getBoundingClientRect()
        const clickX = ((e.clientX - rect.left) / rect.width) * 100
        const clickY = ((e.clientY - rect.top) / rect.height) * 100

        let view = 'front'
        let mappedX = clickX * 2 // Normalize 0-50 to 0-100

        if (clickX >= 50) {
            view = 'back'
            mappedX = (clickX - 50) * 2 // Normalize 50-100 to 0-100
        }

        onPointSelect(`${view}:${mappedX.toFixed(2)},${clickY.toFixed(2)}`)
    }

    return (
        <div className="bg-white rounded-[2.5rem] p-6 border border-slate-200 shadow-2xl space-y-6 animate-fade-in max-w-2xl mx-auto overflow-hidden">
            {/* Professional Header */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <div className="w-1.5 h-6 bg-primary rounded-full" />
                        {t('common.anatomy_selector.title')}
                    </h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1 ml-4.5">{t('common.anatomy_selector.subtitle')}</p>
                </div>
                <div className="bg-slate-50 px-4 py-2 rounded-full border border-slate-100 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest italic">{t('common.anatomy_selector.live_point')}</span>
                </div>
            </div>

            {/* Main Interactive Map */}
            <div className="relative group/map">
                {/* Labels */}
                <div className="absolute top-0 left-0 right-0 flex justify-around pointer-events-none z-10 px-4">
                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] font-mono py-2">{t('common.anatomy_selector.front_view')}</span>
                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em] font-mono py-2">{t('common.anatomy_selector.back_view')}</span>
                </div>

                {/* Vertical Separator */}
                <div className="absolute left-1/2 top-10 bottom-4 w-px bg-slate-100 -translate-x-1/2 pointer-events-none" />

                {/* Actionable Image Area */}
                <div
                    ref={containerRef}
                    className="relative w-full aspect-square max-h-[500px] overflow-hidden rounded-3xl cursor-crosshair transition-all duration-500 group-hover/map:shadow-inner"
                    onClick={handleImageClick}
                >
                    <img
                        src={APP_ASSETS.BODY_MAP}
                        alt="Anatomical Chart"
                        className="w-full h-full object-contain"
                        draggable={false}
                    />

                    {/* Interactive Overlay Grid Effect */}
                    <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
                        style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 0)', backgroundSize: '16px 16px' }} />

                    {/* Point Marker */}
                    {pointPos && (
                        <div
                            className="absolute pointer-events-none transition-all duration-300 z-20"
                            style={{
                                left: `${pointPos.x}%`,
                                top: `${pointPos.y}%`,
                                transform: 'translate(-50%, -50%)'
                            }}
                        >
                            <div className="relative flex flex-col items-center">
                                {/* Pulsing Ring */}
                                <div className="absolute w-8 h-8 bg-orange-500/30 rounded-full animate-ping -translate-x-0 -translate-y-0" />

                                {/* Core Pin */}
                                <div className="w-6 h-6 bg-white rounded-full border-4 border-orange-500 shadow-xl flex items-center justify-center relative">
                                    <MapPin className="w-2.5 h-2.5 text-orange-500 fill-orange-500" />
                                </div>

                                {/* Label Tooltip */}
                                <div className="bg-slate-900/90 backdrop-blur-md text-white text-[8px] font-black uppercase px-2 py-0.5 rounded-md shadow-2xl tracking-[0.2em] border border-white/10 mt-2 whitespace-nowrap">
                                    {t('common.anatomy_selector.marker_label')}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Instruction Banner */}
            <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 flex items-start gap-4">
                <div className="p-2 bg-primary/10 rounded-xl">
                    <Crosshair className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1">
                    <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest mb-1.5">{t('common.anatomy_selector.instructions_title')}</h4>
                    <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                        {t('common.anatomy_selector.instructions_text')}
                    </p>
                </div>
            </div>
        </div>
    )
}

export default AnatomySelector
