import Link from 'next/link'
import { Shield, ChevronLeft, Lock, Eye, FileText, Database, Globe, UserCheck } from 'lucide-react'

export default function PrivacyPolicy() {
    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans selection:bg-primary/20">
            {/* Header / Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 transition-transform group-hover:scale-110">
                            <Shield className="text-white w-6 h-6" />
                        </div>
                        <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white uppercase">Medsoccer <span className="text-primary">Pro</span></span>
                    </Link>
                    <Link href="/" className="flex items-center gap-2 text-sm font-black text-slate-500 hover:text-primary transition-colors uppercase tracking-widest">
                        <ChevronLeft className="w-4 h-4" />
                        Volver
                    </Link>
                </div>
            </nav>

            <main className="max-w-4xl mx-auto px-6 pt-32 pb-24">
                {/* Hero section */}
                <div className="mb-16 text-center md:text-left">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-widest mb-6 border border-emerald-200 dark:border-emerald-800">
                        <UserCheck className="w-3 h-3" />
                        Cumplimiento GDPR Verificado
                    </div>
                    <h1 className="text-4xl md:text-6xl font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tight leading-none">
                        Política de <span className="text-primary italic">Privacidad</span>
                    </h1>
                    <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-2xl leading-relaxed italic">
                        Tu privacidad es nuestra prioridad absoluta. En Medsoccer Pro, protegemos tus datos médicos y deportivos con estándares de seguridad de grado militar.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-4 justify-center md:justify-start">
                        <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                            Última actualización: 26 de enero, 2026
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 italic">
                            Versión 2.0
                        </div>
                    </div>
                </div>

                {/* Key Points Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-20">
                    <div className="premium-card p-8 bg-white/60 dark:bg-slate-900/60 border-indigo-500/10 hover:border-indigo-500/30 transition-colors">
                        <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6">
                            <Lock className="text-indigo-500 w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white mb-3 uppercase tracking-tight">Seguridad</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed font-medium">Encriptación AES-256 en reposo y SSL/TLS en tránsito. Tus datos están blindados.</p>
                    </div>
                    <div className="premium-card p-8 bg-white/60 dark:bg-slate-900/60 border-emerald-500/10 hover:border-emerald-500/30 transition-colors">
                        <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6">
                            <Eye className="text-emerald-500 w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white mb-3 uppercase tracking-tight">Transparencia</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed font-medium">Nunca vendemos tus datos ni los compartimos sin tu consentimiento explícito.</p>
                    </div>
                </div>

                {/* Content Sections */}
                <div className="space-y-12 text-slate-800 dark:text-slate-300">
                    <section className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-black prose-headings:uppercase prose-headings:tracking-tight prose-strong:text-slate-900 dark:prose-strong:text-white">
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">01</span>
                            Información General
                        </h2>
                        <p className="leading-7">
                            <strong>Medsoccer Pro</strong> es una plataforma de gestión médica y rendimiento deportivo diseñada para clubes profesionales. Esta política se aplica a todos los datos procesados por nuestra plataforma, garantizando el cumplimiento total de la <strong>GDPR (Unión Europea)</strong>.
                        </p>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">02</span>
                            Datos que recopilamos
                        </h2>
                        <p>Recopilamos datos en tres categorías principales para optimizar tu rendimiento y salud:</p>
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 list-none p-0">
                            {[
                                { title: 'Datos Básicos', sub: 'Nombre, Email, Foto, DNI' },
                                { title: 'Datos Médicos', sub: 'Lesiones, Alergias, Diagnósticos' },
                                { title: 'Rendimiento', sub: 'GPS, VALD, Wellness, Carga' },
                                { title: 'Uso Ap', sub: 'IP, Registros de acceso, Dispositivo' }
                            ].map((item, i) => (
                                <li key={i} className="flex items-center gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                                    <div className="w-2 h-2 rounded-full bg-primary" />
                                    <div>
                                        <p className="font-black text-xs uppercase tracking-widest text-slate-900 dark:text-white m-0 leading-none">{item.title}</p>
                                        <p className="text-[10px] text-slate-500 m-0 mt-1 uppercase font-bold opacity-60 tracking-tight">{item.sub}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">03</span>
                            Base Legal del Tratamiento
                        </h2>
                        <p>
                            El tratamiento de tus datos médicos (Categoría Especial - Art. 9 GDPR) se basa únicamente en tu <strong>consentimiento explícito</strong>, el cual puedes revocar en cualquier momento desde la configuración de tu perfil en la aplicación móvil.
                        </p>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">04</span>
                            Seguridad y Conservación
                        </h2>
                        <div className="bg-slate-900 rounded-3xl p-8 my-8 text-white relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full -mr-32 -mt-32 blur-3xl" />
                            <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center">
                                <div className="flex-1">
                                    <h4 className="text-xl font-black uppercase mb-4 tracking-tight leading-none">Blindaje de Datos</h4>
                                    <p className="text-sm text-slate-400 font-medium leading-relaxed">
                                        Mantenemos los logs de auditoría durante 3 años y los datos médicos mientras dure tu vínculo con el club + 5 años adicionales por obligación legal. Todos los datos se eliminan de forma irreversible al finalizar estos plazos.
                                    </p>
                                </div>
                                <div className="flex gap-4">
                                    <div className="bg-white/10 p-4 rounded-2xl flex flex-col items-center">
                                        <FileText className="w-6 h-6 text-primary mb-2" />
                                        <span className="text-[8px] font-black uppercase tracking-widest leading-none">AES-256</span>
                                    </div>
                                    <div className="bg-white/10 p-4 rounded-2xl flex flex-col items-center">
                                        <Database className="w-6 h-6 text-primary mb-2" />
                                        <span className="text-[8px] font-black uppercase tracking-widest leading-none">BACKUPS</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">05</span>
                            Tus Derechos
                        </h2>
                        <p>Como dueño de tus datos, tienes derecho a:</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 my-8">
                            {['Acceso', 'Rectificación', 'Supresión', 'Portabilidad', 'Oposición', 'Limitación'].map((d, i) => (
                                <div key={i} className="bg-muted/30 p-4 rounded-2xl text-center border border-border/50 transition-all hover:border-primary/30 hover:-translate-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-900 dark:text-white m-0">{d}</p>
                                </div>
                            ))}
                        </div>
                        <p className="text-sm italic opacity-70">
                            Para ejercer cualquiera de estos derechos, puedes escribirnos a <code className="text-primary font-bold">privacy@medsoccerpro.com</code> o tramitarlo directamente desde tu perfil en la aplicación móvil Medsoccer Pro.
                        </p>
                    </section>

                    <hr className="border-slate-200 dark:border-slate-800 my-16" />

                    <div className="text-center">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-[3px] mb-8">© 2026 Medsoccer Pro • Global Support Team</p>
                        <div className="flex justify-center gap-8">
                            <Link href="/terms" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline decoration-2 underline-offset-8 transition-all">Términos de Servicio</Link>
                            <Link href="mailto:privacy@medsoccerpro.com" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline decoration-2 underline-offset-8 transition-all">Contactar DPO</Link>
                        </div>
                    </div>
                </div>
            </main>

            {/* Sticky footer for mobile */}
            <div className="md:hidden fixed bottom-6 left-6 right-6 z-50">
                <Link href="mailto:privacy@medsoccerpro.com" className="flex items-center justify-center bg-slate-900 dark:bg-blue-600 text-white py-4 rounded-2xl shadow-xl font-black text-xs uppercase tracking-widest">
                    <Globe className="w-4 h-4 mr-2" />
                    English Version Available
                </Link>
            </div>
        </div>
    )
}
