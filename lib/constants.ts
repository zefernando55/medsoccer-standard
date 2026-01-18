export const EXERCISE_TYPES = [
    { label: 'Movilidad', value: 'Movilidad', isCategory: false },
    {
        label: 'Estabilidad',
        options: [
            { label: 'CORE', value: 'CORE' },
            { label: 'Propiocepción', value: 'Propiocepcion' }
        ]
    },
    {
        label: 'Fuerza',
        options: [
            { label: 'Estructural', value: 'Estructural' },
            { label: 'Funcional', value: 'Funcional' }
        ]
    },
    {
        label: 'Patrones Básicos',
        options: [
            { label: 'Carrera', value: 'Carrera' },
            { label: 'CDD', value: 'CDD' }, // Cambios de Direccion
            { label: 'Acc/Dcc', value: 'Acc/Dcc' }, // Aceleracion/Desaceleracion
            { label: 'Saltos', value: 'Saltos' }
        ]
    },
    {
        label: 'Patrones Específicos',
        options: [
            { label: 'Téc. Ind. Ofensiva', value: 'Tc ind of' },
            { label: 'Téc. Ind. Defensiva', value: 'Tc ind Def' },
            { label: 'Combinaciones', value: 'Combinaciones' },
            { label: 'Grupal', value: 'Grupal' },
            { label: 'Colectiva', value: 'Colectica' }
        ]
    }
]

export const FACILITIES = [
    'Gimnasio Principal',
    'Gimnasio Cantera',
    'Campo Césped',
    'Campo Anexo'
]

export const MATERIALS = [
    'Máquinas',
    'Mancuernas',
    'Discos/Barras',
    'Gomas',
    'Conos',
    'Vallas',
    'Picas',
    'Porterías',
    'Balones',
    'Aros'
]
