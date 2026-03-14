const fs = require('fs');

const blocks = {
  es: `        vald: {
            title: 'VALD Hub',
            hub_title: 'Central de Inteligencia Bio-mecánica',
            back_to_hub: 'Volver al Hub',
            detailed_analysis: 'Análisis detallado de evolución y asimetrías',
            team_evolution: 'Evolución del Equipo',
            max_mode: 'Máximos',
            mean_mode: 'Medios',
            team_max: 'Máximo Equipo',
            team_mean: 'Media Equipo',
            day_max: 'Máximo Día',
            day_mean: 'Media Día',
            avg_left: 'Promedio Izq',
            avg_right: 'Promedio Der',
            last_team_mean: 'Última Media Equipo',
            right_leg: 'Pierna Derecha',
            total_jumps_month: 'Total Saltos / Mes',
            group_performance: 'Rendimiento Grupal',
            avg_asymmetry: 'Asimetría Media',
            alert: 'Alerta',
            critical: 'Crítica',
            normal: 'Normal',
            individual_results: 'Resultados Individuales',
            player: 'Jugador',
            date: 'Fecha',
            peak: 'Pico',
            mean: 'Media',
            region_type: 'Región / Tipo',
            l_r_peak: 'L / R (Pico)',
            l_r_mean: 'L / R (Media)',
            movement: 'Movimiento',
            asymmetry_short: 'Asimetría',
            device_short: 'Dispositivo',
            unknown: 'Desconocido',
            vald_record: 'FICHA VALD',
            detailed_results: 'Resultados Detallados',
            close_record: 'Cerrar Ficha',
            back_to_assessments: 'Valoraciones',
            view: 'VER',
            records: 'Registros',
            no_sync_data: 'No hay datos de VALD sincronizados',
            config_desc: 'Configura la API o importa tests mediante CSV para empezar.',
            config_btn: 'Configurar Integración',
            jump_height: 'Altura Salto',
            mobility: 'Movilidad',
            peak_max: 'Pico / Max',
            peak_max_short: 'Pico / Máximo',
            rfd: 'RFD',
            impulse: 'Impulso'
        },`,
  en: `        vald: {
            title: 'VALD Hub',
            hub_title: 'Bio-mechanic Intelligence Center',
            back_to_hub: 'Back to Hub',
            detailed_analysis: 'Detailed evolution and asymmetry analysis',
            team_evolution: 'Team Evolution',
            max_mode: 'Max',
            mean_mode: 'Mean',
            team_max: 'Team Max',
            team_mean: 'Team Mean',
            day_max: 'Day Max',
            day_mean: 'Day Mean',
            avg_left: 'Avg Left',
            avg_right: 'Avg Right',
            last_team_mean: 'Last Team Mean',
            right_leg: 'Right Leg',
            total_jumps_month: 'Total Jumps / Month',
            group_performance: 'Group Performance',
            avg_asymmetry: 'Avg Asymmetry',
            alert: 'Alert',
            critical: 'Critical',
            normal: 'Normal',
            individual_results: 'Individual Results',
            player: 'Player',
            date: 'Date',
            peak: 'Peak',
            mean: 'Mean',
            region_type: 'Region / Type',
            l_r_peak: 'L / R (Peak)',
            l_r_mean: 'L / R (Mean)',
            movement: 'Movement',
            asymmetry_short: 'Asymmetry',
            device_short: 'Device',
            unknown: 'Unknown',
            vald_record: 'VALD RECORD',
            detailed_results: 'Detailed Results',
            close_record: 'Close Record',
            back_to_assessments: 'Assessments',
            view: 'VIEW',
            records: 'Records',
            no_sync_data: 'No synced VALD data',
            config_desc: 'Configure API or import CSV tests to start.',
            config_btn: 'Configure Integration',
            jump_height: 'Jump Height',
            mobility: 'Mobility',
            peak_max: 'Peak / Max',
            peak_max_short: 'Peak / Maximum',
            rfd: 'RFD',
            impulse: 'Impulse'
        },`,
  fr: `        vald: {
            title: 'VALD Hub',
            hub_title: 'Centre d Intelligence Bio-mécanique',
            back_to_hub: 'Retour au Hub',
            detailed_analysis: 'Analyse détaillée évolution et asymétries',
            team_evolution: 'Évolution Équipe',
            max_mode: 'Max',
            mean_mode: 'Moyen',
            team_max: 'Équipe Max',
            team_mean: 'Équipe Moyen',
            day_max: 'Max Jour',
            day_mean: 'Moyen Jour',
            avg_left: 'Moy Gauche',
            avg_right: 'Moy Droite',
            last_team_mean: 'Dernière Moyenne Équipe',
            right_leg: 'Jambe Droite',
            total_jumps_month: 'Sauts Totaux / Mois',
            group_performance: 'Perf. Groupe',
            avg_asymmetry: 'Asymétrie Moyenne',
            alert: 'Alerte',
            critical: 'Critique',
            normal: 'Normale',
            individual_results: 'Résultats Individuels',
            player: 'Joueur',
            date: 'Date',
            peak: 'Pic',
            mean: 'Moyenne',
            region_type: 'Région / Type',
            l_r_peak: 'G / D (Pic)',
            l_r_mean: 'G / D (Moy)',
            movement: 'Mouvement',
            asymmetry_short: 'Asymétrie',
            device_short: 'Appareil',
            unknown: 'Inconnu',
            vald_record: 'FICHE VALD',
            detailed_results: 'Résultats Détaillés',
            close_record: 'Fermer Fiche',
            back_to_assessments: 'Évaluations',
            view: 'VOIR',
            records: 'Enregistrements',
            no_sync_data: 'Aucune donnée VALD',
            config_desc: 'Configurez l API ou importez des CSV pour commencer.',
            config_btn: 'Configurer',
            jump_height: 'Hauteur Saut',
            mobility: 'Mobilité',
            peak_max: 'Pic / Max',
            peak_max_short: 'Pic / Maximum',
            rfd: 'RFD',
            impulse: 'Impulsion'
        },`,
  ru: `        vald: {
            title: 'VALD Hub',
            hub_title: 'Биомеханический Центр',
            back_to_hub: 'Назад в Hub',
            detailed_analysis: 'Детальный анализ эволюции и асимметрии',
            team_evolution: 'Эволюция Команды',
            max_mode: 'Макс',
            mean_mode: 'Средн',
            team_max: 'Макс Команды',
            team_mean: 'Средн Команды',
            day_max: 'Макс День',
            day_mean: 'Средн День',
            avg_left: 'Средн Лев',
            avg_right: 'Средн Прав',
            last_team_mean: 'Посл Средн Команды',
            right_leg: 'Правая Нога',
            total_jumps_month: 'Всего Прыжков / Мес',
            group_performance: 'Результат Группы',
            avg_asymmetry: 'Средн Асимметрия',
            alert: 'Тревога',
            critical: 'Критич',
            normal: 'Норма',
            individual_results: 'Инд. Результаты',
            player: 'Игрок',
            date: 'Дата',
            peak: 'Пик',
            mean: 'Средн',
            region_type: 'Регион / Тип',
            l_r_peak: 'Л / П (Пик)',
            l_r_mean: 'Л / П (Средн)',
            movement: 'Движение',
            asymmetry_short: 'Асимметрия',
            device_short: 'Устройство',
            unknown: 'Неизвестно',
            vald_record: 'ЗАПИСЬ VALD',
            detailed_results: 'Детальные Результаты',
            close_record: 'Закрыть',
            back_to_assessments: 'Оценки',
            view: 'СМОТРЕТЬ',
            records: 'Записи',
            no_sync_data: 'Нет данных VALD',
            config_desc: 'Настройте API или импортируйте CSV для начала.',
            config_btn: 'Настроить Интеграцию',
            jump_height: 'Высота Прыжка',
            mobility: 'Мобильность',
            peak_max: 'Пик / Макс',
            peak_max_short: 'Пик / Максимум',
            rfd: 'RFD',
            impulse: 'Импульс'
        },`
};

const regex = /vald:\s*\{[^]*?\n\s*left:\s*['"`][^]*?\}(?:,|$)/; 
// Wait, the previous block I saw was:
// 442:   vald: {,
// 443:      back_to_hub: ...
// 462:      individual_results: ...
// Let's use an exact string replacement

for (const lang of Object.keys(blocks)) {
    const file = `/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/lib/i18n/dictionaries/${lang}.ts`;
    let content = fs.readFileSync(file, 'utf8');

    // Remove the broken object starting from "vald: {,"
    const brokenRegex = /vald:\s*\{,?\s*(?:back_to_hub:\s*['"`][^]+?)?individual_results:[^]*?\},?/g;
    
    // There might be another broken vald block at root without "individual_results" but with "left:". 
    // Let's just find the exact block around consultations
    
    const afterConsultationRegex = /(consultations:\s*\{\s*title:\s*[^}]+?\},)([\s\S]*?)(export\s*const|field:\s*\{|$)/;
    
    content = content.replace(afterConsultationRegex, (m, p1, p2, p3) => {
        // Find whatever vald structure was inside p2, remove it fully!
        let cleanP2 = p2.replace(/vald:\s*\{[\s\S]*?(?=\n\s*(?:field|load|evolution_vald|strength|chart_speed|health|empty|modal|\w+):)/, '');
        // Append the proper one
        return p1 + '\n' + blocks[lang] + '\n' + cleanP2 + p3;
    });

    // Also remove any dangling vald block that contains "hub_title:" or "back_to_hub:" recursively just to be safe.
    content = content.replace(/vald:\s*\{[\s\S]*?hub_title:[\s\S]*?\}(?:,|\n)/g, '');
    
    // The previous script might have left a malformed `vald: {,` block.
    // Let's clean it up entirely.
    content = content.replace(/vald:\s*\{,[\s\S]*?\},?/g, '');

    // Finally re-inject safely after "consultations"
    content = content.replace(/(consultations:\s*\{\s*title:\s*[^}]+?\},)/, "$1\n" + blocks[lang] + '\n');
    
    fs.writeFileSync(file, content);
}

