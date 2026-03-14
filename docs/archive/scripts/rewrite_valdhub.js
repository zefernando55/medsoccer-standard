const fs = require('fs');
const file = "/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/components/VALDHub.tsx";
let content = fs.readFileSync(file, 'utf8');

// Fix text strings
const replacements = [
    { from: "'Pico / Max'", to: "t('vald.peak_max')" },
    { from: "'Media'", to: "t('vald.mean_mode')" },
    { from: "'RFD'", to: "t('vald.rfd')" },
    { from: "'Impulso'", to: "t('vald.impulse')" },
    { from: ">Volver al Hub", to: ">{t('vald.back_to_hub')}" },
    { from: ">Análisis detallado de evolución y asimetrías", to: ">{t('vald.detailed_analysis')}" },
    { from: ">Evolución del Equipo ({unit})", to: ">{t('vald.team_evolution')} ({unit})" },
    { from: ">Máximos</button>", to: ">{t('vald.max_mode')}</button>" },
    { from: ">Medios</button>", to: ">{t('vald.mean_mode')}</button>" },
    { from: "name={aggMode === 'max' ? \"Máximo Equipo\" : \"Media Equipo\"}", to: "name={aggMode === 'max' ? t('vald.team_max') : t('vald.team_mean')}" },
    { from: "name=\"Promedio Izq\"", to: "name={t('vald.avg_left')}" },
    { from: "name=\"Promedio Der\"", to: "name={t('vald.avg_right')}" },
    { from: "name={aggMode === 'max' ? \"Máximo Día\" : \"Media Día\"}", to: "name={aggMode === 'max' ? t('vald.day_max') : t('vald.day_mean')}" },
    { from: ">Última Media Equipo<", to: ">{t('vald.last_team_mean')}<" },
    { from: "> Pierna Derecha", to: "> {t('vald.right_leg')}" },
    { from: ">Total Saltos / Mes<", to: ">{t('vald.total_jumps_month')}<" },
    { from: "> Rendimiento Grupal", to: "> {t('vald.group_performance')}" },
    { from: ">Asimetría Media<", to: ">{t('vald.avg_asymmetry')}<" },
    { from: " Alerta {lastEvolution.imbalance > 15 ? 'Crítica' : 'Normal'}", to: " {t('vald.alert')} {lastEvolution.imbalance > 15 ? t('vald.critical') : t('vald.normal')}" },
    { from: ">Resultados Individuales<", to: ">{t('vald.individual_results')}<" },
    { from: ">Jugador<", to: ">{t('vald.player')}<" },
    { from: ">Fecha<", to: ">{t('vald.date')}<" },
    { from: ">Pico (cm)<", to: ">{t('vald.peak')} (cm)<" },
    { from: ">Media (cm)<", to: ">{t('vald.mean')} (cm)<" },
    { from: ">Región / Tipo<", to: ">{t('vald.region_type')}<" },
    { from: ">L / R (Pico)<", to: ">{t('vald.l_r_peak')}<" },
    { from: ">L / R (Media)<", to: ">{t('vald.l_r_mean')}<" },
    { from: ">Movimiento<", to: ">{t('vald.movement')}<" },
    { from: ">Asimetría<", to: ">{t('vald.asymmetry_short')}<" },
    { from: ">Dispositivo<", to: ">{t('vald.device_short')}<" },
    { from: "'Desconocido'", to: "t('vald.unknown')" },
    { from: "FICHA VALD -", to: "{t('vald.vald_record')} -" },
    { from: "Resultados Detallados -", to: "{t('vald.detailed_results')} -" },
    { from: ">Cerrar Ficha<", to: ">{t('vald.close_record')}<" },
    { from: ">Central de Inteligencia Bio-mecánica<", to: ">{t('vald.hub_title')}<" },
    { from: ">Valoraciones<", to: ">{t('vald.back_to_assessments')}<" },
    { from: " VER <ChevronRight", to: " {t('vald.view')} <ChevronRight" },
    { from: ">Registros<", to: ">{t('vald.records')}<" },
    { from: ">No hay datos de VALD sincronizados<", to: ">{t('vald.no_sync_data')}<" },
    { from: ">Configura la API o importa tests mediante CSV para empezar.<", to: ">{t('vald.config_desc')}<" },
    { from: ">Configurar Integración<", to: ">{t('vald.config_btn')}<" },
    { from: "return 'Altura Salto'", to: "return t('vald.jump_height')" },
    { from: "return 'Movilidad'", to: "return t('vald.mobility')" },
    { from: "return 'Pico / Max'", to: "return t('vald.peak_max')" },
    { from: "return 'Pico / Máximo'", to: "return t('vald.peak_max_short')" }
];

let changed = false;

// Add useI18n import and usage if not exists
if (!content.includes('useI18n')) {
    content = content.replace("import { useState, useMemo } from 'react'", "import { useState, useMemo } from 'react'\nimport { useI18n } from '@/lib/i18n/I18nContext'");
    content = content.replace("export default function VALDHub({ valdTests, players, organizationId }: VALDHubProps) {", "export default function VALDHub({ valdTests, players, organizationId }: VALDHubProps) {\n    const { t } = useI18n()");
    changed = true;
}

replacements.forEach(r => {
    if (content.indexOf(r.from) !== -1) {
        content = content.replace(new RegExp(r.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), r.to);
        changed = true;
    } else {
        console.log("Not found:", r.from);
    }
});

if (changed) {
    fs.writeFileSync(file, content);
    console.log("Updated VALDHub.tsx");
} else {
    console.log("No changes made.");
}
