import Link from 'next/link'
import { FileText, ChevronLeft, Scale, Globe, AlertTriangle, ShieldCheck, HeartPulse, CreditCard } from 'lucide-react'

export default function TermsOfService() {
    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans selection:bg-primary/20">
            {/* Header / Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 transition-transform group-hover:scale-110">
                            <Scale className="text-white w-6 h-6" />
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
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest mb-6 border border-indigo-200 dark:border-indigo-800">
                        <FileText className="w-3 h-3" />
                        Acuerdo de Licencia de Usuario Final
                    </div>
                    <h1 className="text-4xl md:text-6xl font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tight leading-none">
                        Términos de <span className="text-primary italic">Servicio</span>
                    </h1>
                    <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-2xl leading-relaxed italic">
                        Lea atentamente estas condiciones antes de utilizar la plataforma. Al acceder a Medsoccer Pro, usted acepta estar legalmente vinculado por este acuerdo.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-4 justify-center md:justify-start">
                        <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                            Vigente desde: 26 de enero, 2026
                        </div>
                    </div>
                </div>

                {/* Content Sections */}
                <div className="space-y-12 text-slate-800 dark:text-slate-300">
                    <section className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-black prose-headings:uppercase prose-headings:tracking-tight prose-strong:text-slate-900 dark:prose-strong:text-white">
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">01</span>
                            Aceptación de los Términos
                        </h2>
                        <p className="leading-7">
                            El acceso y uso de la aplicación móvil y plataforma web Medsoccer Pro implica la aceptación total de estos términos. Si no está de acuerdo con alguna parte, <strong>no debe utilizar nuestros servicios</strong>.
                        </p>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">02</span>
                            Uso de la Plataforma
                        </h2>
                        <p>
                            Medsoccer Pro es una herramienta profesional de gestión deportiva. El usuario se compromete a:
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-8">
                            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                <AlertTriangle className="text-amber-500 w-8 h-8 mb-4" />
                                <h4 className="text-sm font-black uppercase tracking-widest mb-2 m-0 leading-none">Datos Verídicos</h4>
                                <p className="text-xs text-slate-500 m-0 font-medium leading-relaxed">Proporcionar información médica y de rendimiento real y precisa para garantizar su seguridad física.</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                <ShieldCheck className="text-blue-500 w-8 h-8 mb-4" />
                                <h4 className="text-sm font-black uppercase tracking-widest mb-2 m-0 leading-none">Confidencialidad</h4>
                                <p className="text-xs text-slate-500 m-0 font-medium leading-relaxed">No compartir credenciales de acceso ni revelar datos de otros miembros del club o staff técnico.</p>
                            </div>
                        </div>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">03</span>
                            Advertencia Médica
                        </h2>
                        <div className="bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/50 p-8 rounded-[2rem] my-8 flex gap-6">
                            <HeartPulse className="text-rose-500 w-12 h-12 shrink-0 hidden md:block" />
                            <div>
                                <h4 className="text-rose-600 dark:text-rose-400 font-black uppercase tracking-widest text-sm mb-2">Aviso Crítico</h4>
                                <p className="text-sm text-rose-800 dark:text-rose-200 italic m-0">
                                    Medsoccer Pro es una herramienta de apoyo para profesionales médicos y deportivos. Los datos generados por la app (RPE, Wellness) no sustituyen el diagnóstico clínico. En caso de dolor agudo o malestar, consulte inmediatamente con el staff médico de su club.
                                </p>
                            </div>
                        </div>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">04</span>
                            Propiedad Intelectual
                        </h2>
                        <p>
                            Todo el software, algoritmos, diseños de interfaz y marcas registradas son propiedad exclusiva de <strong>Medsoccer Pro</strong>. Queda prohibida cualquier reproducción total o parcial sin autorización expresa por escrito.
                        </p>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">05</span>
                            Suscripciones y Pagos
                        </h2>
                        <div className="bg-slate-50 dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-8 items-center">
                            <CreditCard className="w-16 h-16 text-primary opacity-20" />
                            <p className="text-sm m-0 leading-relaxed font-medium">
                                Los términos relativos a la facturación, cancelación de cuentas de clubes y periodos de prueba se rigen por los acuerdos comerciales específicos firmados entre Medsoccer Pro y su entidad deportiva.
                            </p>
                        </div>

                        <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3 mt-16">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">06</span>
                            Limitación de Responsabilidad
                        </h2>
                        <p>
                            Medsoccer Pro no será responsable de lesiones o perjuicios derivados de un uso incorrecto de la aplicación, falta de conexión a red o ingreso de datos erróneos por parte del usuario final.
                        </p>
                    </section>

                    <hr className="border-slate-200 dark:border-slate-800 my-16" />

                    <div className="text-center">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-[3px] mb-8">© 2026 Medsoccer Pro • Todos los derechos reservados</p>
                        <div className="flex justify-center gap-8">
                            <Link href="/privacy" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline decoration-2 underline-offset-8 transition-all">Política de Privacidad</Link>
                            <Link href="mailto:support@medsoccerpro.com" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline decoration-2 underline-offset-8 transition-all">Soporte Técnico</Link>
                        </div>
                    </div>
                </div>
            </main>

            {/* Sticky footer for mobile */}
            <div className="md:hidden fixed bottom-6 left-6 right-6 z-50">
                <Link href="/privacy" className="flex items-center justify-center bg-slate-900 dark:bg-blue-600 text-white py-4 rounded-2xl shadow-xl font-black text-xs uppercase tracking-widest">
                    <Globe className="w-4 h-4 mr-2" />
                    Ver Privacidad
                </Link>
            </div>
        </div>
    )
}
