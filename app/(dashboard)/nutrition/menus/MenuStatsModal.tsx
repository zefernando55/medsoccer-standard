import { useState, useEffect } from 'react'
import { X, Calendar, Utensils, Users, ChevronDown, ChevronUp, User } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface MenuStatsModalProps {
    menu: any // WeeklyMenu
    onClose: () => void
    supabase: any
}

interface DishStat {
    id: string
    name: string
    count: number
    players: { id: string; name: string; photo_url: string | null }[]
}

interface DailyStats {
    lunch: DishStat[]
    dinner: DishStat[]
}

export default function MenuStatsModal({ menu, onClose, supabase }: MenuStatsModalProps) {
    const [loading, setLoading] = useState(true)
    const [activeDay, setActiveDay] = useState(0)
    const [stats, setStats] = useState<Record<number, DailyStats>>({})
    const [expandedDish, setExpandedDish] = useState<string | null>(null)

    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

    useEffect(() => {
        const fetchData = async () => {
            try {
                // 1. Fetch Options (to get dish names)
                const { data: optionsData, error: optionsError } = await supabase
                    .from('daily_menu_options')
                    .select('*')
                    .eq('weekly_menu_id', menu.id)

                if (optionsError) throw optionsError

                // Map options by day/meal/id
                const optionsMap: Record<string, string> = {} // optionId -> name
                const optionsStructure: Record<number, Record<'lunch' | 'dinner', any[]>> = {}

                optionsData?.forEach((dayOption: any) => {
                    if (!optionsStructure[dayOption.day_of_week]) {
                        optionsStructure[dayOption.day_of_week] = { lunch: [], dinner: [] }
                    }
                    // options is JSONB array
                    const activeOptions = dayOption.options || []
                    optionsStructure[dayOption.day_of_week][dayOption.meal_type] = activeOptions

                    activeOptions.forEach((opt: any) => {
                        optionsMap[opt.id] = opt.name
                    })
                })

                // 2. Fetch Selections (who chose what)
                // We fetch all selections for this menu, the DB trigger ensures they have organization_id
                const { data: selectionsData, error: selectionsError } = await supabase
                    .from('player_menu_selections')
                    .select('date, meal_type, option_id, players(id, name, photo_url)')
                    .eq('weekly_menu_id', menu.id)

                if (selectionsError) throw selectionsError

                // 3. Aggregate Stats
                const newStats: Record<number, DailyStats> = {}

                // Initialize structure for all days
                for (let i = 0; i < 7; i++) {
                    newStats[i] = { lunch: [], dinner: [] }
                    const dayOptions = optionsStructure[i]
                    if (dayOptions) {
                        (['lunch', 'dinner'] as const).forEach(meal => {
                            if (dayOptions[meal]) {
                                newStats[i][meal] = dayOptions[meal].map((opt: any) => ({
                                    id: opt.id,
                                    name: opt.name,
                                    count: 0,
                                    players: []
                                }))
                            }
                        })
                    }
                }

                // Fill with selections using robust date matching
                const menuStartStr = menu.week_start_date // YYYY-MM-DD

                selectionsData?.forEach((sel: any) => {
                    const selDateStr = sel.date // YYYY-MM-DD

                    // Find which day of the week it corresponds to (0-6)
                    const selDate = new Date(selDateStr + 'T12:00:00') // Noon to avoid TZ issues
                    const menuStart = new Date(menuStartStr + 'T12:00:00')

                    const diffDays = Math.round((selDate.getTime() - menuStart.getTime()) / (1000 * 60 * 60 * 24))
                    const normalizedDay = diffDays

                    if (normalizedDay >= 0 && normalizedDay < 7 && newStats[normalizedDay]) {
                        const mealType = sel.meal_type as 'lunch' | 'dinner'
                        const mealStats = newStats[normalizedDay][mealType]

                        if (mealStats) {
                            const dishStat = mealStats.find(d => d.id === sel.option_id)
                            if (dishStat) {
                                dishStat.count++
                                if (sel.players) {
                                    dishStat.players.push(sel.players)
                                }
                            }
                        }
                    }
                })

                setStats(newStats)

            } catch (err) {
                console.error('Error fetching stats:', err)
            } finally {
                setLoading(false)
            }
        }

        if (menu.id) {
            fetchData()
        }
    }, [menu.id])

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
            <div className="bg-card w-full max-w-6xl h-[90vh] rounded-[40px] shadow-2xl overflow-hidden border border-border flex flex-col animate-in slide-in-from-bottom-5 duration-300">
                {/* Header */}
                <div className="p-8 border-b border-border flex justify-between items-center bg-muted/20">
                    <div>
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary mb-1">
                            <Calendar className="w-3 h-3" />
                            Semana {format(new Date(menu.week_start_date), 'dd MMM', { locale: es })}
                        </div>
                        <h2 className="text-3xl font-black text-foreground uppercase tracking-tighter">
                            Pedidos de Cocina
                        </h2>
                    </div>
                    <button onClick={onClose} className="p-3 bg-muted hover:bg-muted-foreground/10 rounded-full transition-all">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* Sidebar Tabs */}
                    <div className="w-64 border-r border-border bg-muted/5 p-4 space-y-2 overflow-y-auto">
                        {days.map((day, index) => (
                            <button
                                key={index}
                                onClick={() => setActiveDay(index)}
                                className={`w-full p-4 rounded-2xl text-left transition-all flex items-center justify-between group ${activeDay === index
                                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]'
                                    : 'hover:bg-muted text-muted-foreground'
                                    }`}
                            >
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-black uppercase opacity-60">{index + 1}º Día</span>
                                    <span className="font-bold">{day}</span>
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-8 bg-card relative">
                        {loading ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
                            </div>
                        ) : (
                            <div className="space-y-12">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="w-16 h-16 rounded-3xl bg-primary/10 flex items-center justify-center text-primary">
                                        <Calendar className="w-8 h-8" />
                                    </div>
                                    <h3 className="text-3xl font-black text-foreground">{days[activeDay]}</h3>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                    {/* Lunch */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 pb-2 border-b border-border">
                                            <Utensils className="w-5 h-5 text-primary" />
                                            <h4 className="text-xl font-black uppercase tracking-tight">Almuerzo</h4>
                                        </div>
                                        <div className="space-y-4">
                                            {stats[activeDay]?.lunch.length === 0 ? (
                                                <p className="text-muted-foreground text-sm italic">No hay opciones definidas.</p>
                                            ) : (
                                                stats[activeDay]?.lunch.map(dish => (
                                                    <DishCard
                                                        key={dish.id}
                                                        dish={dish}
                                                        isExpanded={expandedDish === dish.id}
                                                        onToggle={() => setExpandedDish(expandedDish === dish.id ? null : dish.id)}
                                                    />
                                                ))
                                            )}
                                        </div>
                                    </div>

                                    {/* Dinner */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 pb-2 border-b border-border">
                                            <Utensils className="w-5 h-5 text-primary" />
                                            <h4 className="text-xl font-black uppercase tracking-tight">Cena</h4>
                                        </div>
                                        <div className="space-y-4">
                                            {stats[activeDay]?.dinner.length === 0 ? (
                                                <p className="text-muted-foreground text-sm italic">No hay opciones definidas.</p>
                                            ) : (
                                                stats[activeDay]?.dinner.map(dish => (
                                                    <DishCard
                                                        key={dish.id}
                                                        dish={dish}
                                                        isExpanded={expandedDish === dish.id}
                                                        onToggle={() => setExpandedDish(expandedDish === dish.id ? null : dish.id)}
                                                    />
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function DishCard({ dish, isExpanded, onToggle }: { dish: DishStat, isExpanded: boolean, onToggle: () => void }) {
    return (
        <div className={`rounded-3xl border transition-all overflow-hidden ${isExpanded ? 'bg-primary/5 border-primary shadow-md' : 'bg-muted/10 border-border hover:border-primary/30'}`}>
            <div
                onClick={onToggle}
                className="p-5 flex items-center justify-between cursor-pointer"
            >
                <div>
                    <h5 className="font-bold text-foreground text-lg">{dish.name}</h5>
                    <p className="text-xs text-muted-foreground font-medium mt-1">
                        {dish.count} {dish.count === 1 ? 'jugador' : 'jugadores'}
                    </p>
                </div>
                <div className={`flex items-center gap-3 px-4 py-2 rounded-xl font-black text-xl ${dish.count > 0 ? 'bg-white shadow-sm text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {dish.count}
                </div>
            </div>

            {isExpanded && dish.players.length > 0 && (
                <div className="px-5 pb-5 pt-0 animate-in slide-in-from-top-2">
                    <div className="h-[1px] w-full bg-border/50 mb-4" />
                    <div className="grid grid-cols-2 gap-2">
                        {dish.players.map(player => (
                            <div key={player.id} className="flex items-center gap-2 p-2 rounded-xl bg-white/50 border border-border/50">
                                {player.photo_url ? (
                                    <img src={player.photo_url} className="w-6 h-6 rounded-full object-cover" />
                                ) : (
                                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                                        <User className="w-3 h-3 text-muted-foreground" />
                                    </div>
                                )}
                                <span className="text-xs font-bold text-foreground truncate">{player.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
