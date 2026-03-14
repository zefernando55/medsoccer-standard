const fs = require('fs');
const path = require('path');

const additions = {
    es: `        indicators: { attendance: 'ASISTENCIA P/R', load_avg: 'CARGA MEDIA GYM' },
        charts: { objectives: 'OBJETIVOS DE PREVENCIÓN', attendance: 'ASISTENCIA (7 DÍAS)', gym_load: 'VOLUMEN GYM (KG)' },
        label: 'Sesiones',
        no_sessions: 'No hay sesiones',
        try_another_filter: 'Intenta cambiar los filtros para ver más resultados',
        prevention_report: 'INFORME PREVENCIÓN',
        readaptation_report: 'INFORME READAPTACIÓN',
        delete_warning: 'Esta acción eliminará permanentemente la sesión y todos sus registros. ¿Deseas continuar?',
        exercises_count: 'Ejercicios',
        gym_workload: 'Carga de Gimnasio',
        report: 'Ver informe',`,
    en: `        indicators: { attendance: 'R/P ATTENDANCE', load_avg: 'AVG GYM LOAD' },
        charts: { objectives: 'PREVENTION OBJECTIVES', attendance: 'ATTENDANCE (7 DAYS)', gym_load: 'GYM VOLUME (KG)' },
        label: 'Sessions',
        no_sessions: 'No sessions found',
        try_another_filter: 'Try changing the filters to see results',
        prevention_report: 'PREVENTION REPORT',
        readaptation_report: 'READAPTATION REPORT',
        delete_warning: 'This action will permanently delete this session and all its records. Continue?',
        exercises_count: 'Exercises',
        gym_workload: 'Gym Workload',
        report: 'View report',`,
    fr: `        indicators: { attendance: 'PRÉSENCE R/P', load_avg: 'CHARGE MOY GYM' },
        charts: { objectives: 'OBJECTIFS PRÉVENTION', attendance: 'PRÉSENCE (7 JOURS)', gym_load: 'VOLUME GYM (KG)' },
        label: 'Sessions',
        no_sessions: 'Aucune session',
        try_another_filter: 'Essayez de modifier les filtres pour voir plus de résultats',
        prevention_report: 'RAPPORT PRÉVENTION',
        readaptation_report: 'RAPPORT RÉADAPTATION',
        delete_warning: 'Cette action supprimera définitivement la session. Continuer ?',
        exercises_count: 'Exercices',
        gym_workload: 'Charge Gym',
        report: 'Voir rapport',`,
    ru: `        indicators: { attendance: 'ПОСЕЩАЕМОСТЬ R/P', load_avg: 'СРЕДНЯЯ НАГРУЗКА ЗАЛ' },
        charts: { objectives: 'ЦЕЛИ ПРОФИЛАКТИКИ', attendance: 'ПОСЕЩАЕМОСТЬ (7 ДНЕЙ)', gym_load: 'ОБЪЕМ В ЗАЛЕ (КГ)' },
        label: 'Сеансы',
        no_sessions: 'Нет сеансов',
        try_another_filter: 'Попробуйте изменить фильтры',
        prevention_report: 'ОТЧЕТ ПРОФИЛАКТИКИ',
        readaptation_report: 'ОТЧЕТ РЕАДАПТАЦИИ',
        delete_warning: 'Это действие навсегда удалит сеанс. Продолжить?',
        exercises_count: 'Упражнения',
        gym_workload: 'Нагрузка Зал',
        report: 'Посмотреть отчет',`
};

Object.entries(additions).forEach(([lang, block]) => {
    const filePath = path.join('/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/lib/i18n/dictionaries', lang + '.ts');
    let content = fs.readFileSync(filePath, 'utf8');

    // Find the sessions block
    const sessionsRegex = /(sessions:\s*\{)/;
    if (sessionsRegex.test(content)) {
        content = content.replace(sessionsRegex, "$1\n" + block);
        fs.writeFileSync(filePath, content);
        console.log(\`Updated \${lang}\`);
    } else {
        console.error(\`Could not find 'sessions: {' in \${lang}\`);
    }
});
