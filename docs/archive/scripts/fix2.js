const fs = require('fs');
const file = "/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/components/VALDHub.tsx";
let content = fs.readFileSync(file, 'utf8');

const reps = [
  [/Volver al Hub/g, "{t('vald.back_to_hub')}"],
  [/Análisis detallado de evolución y asimetrías/g, "{t('vald.detailed_analysis')}"],
  [/Evolución del Equipo/g, "{t('vald.team_evolution')}"],
  [/Máximos/g, "{t('vald.max_mode')}"],
  [/Medios\b/g, "{t('vald.mean_mode')}"],
  [/Resultados Individuales/g, "{t('vald.individual_results')}"],
  [/Cerrar Ficha/g, "{t('vald.close_record')}"],
  [/Valoraciones\b/g, "{t('vald.back_to_assessments')}"],
  [/Configurar Integración/g, "{t('vald.config_btn')}"],
  [/'Pico \/ Max'/g, "t('vald.peak_max')"],
  [/'Media'/g, "t('vald.mean_mode')"],
  [/'RFD'/g, "t('vald.rfd')"],
  [/'Impulso'/g, "t('vald.impulse')"],
  [/Pico \(\cm\)/g, "{t('vald.peak')} (cm)"],
  [/Media \(\cm\)/g, "{t('vald.mean')} (cm)"]
];

reps.forEach(r => content = content.replace(r[0], r[1]));

fs.writeFileSync(file, content);
