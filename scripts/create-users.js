
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

// Configurar dotenv para leer .env.local
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Error: Faltan variables de entorno en .env.local')
    console.error('Asegúrate de tener NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY')
    process.exit(1)
}

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

const users = [
    {
        email: 'admin@club.com',
        password: 'Admin123!',
        user_metadata: { role: 'admin', full_name: 'Administrador' }
    },
    {
        email: 'fisio@club.com',
        password: 'Fisio123!',
        user_metadata: { role: 'fisio', full_name: 'Fisioterapeuta' }
    },
    {
        email: 'jugador@club.com',
        password: 'Jugador123!',
        user_metadata: { role: 'jugador', full_name: 'Jugador Test' }
    }
]

async function createUsers() {
    console.log('🚀 Creando usuarios de prueba...')

    for (const user of users) {
        console.log(`\nProbando usuario: ${user.email}`)

        // 1. Intentar crear usuario
        const { data, error } = await supabase.auth.admin.createUser({
            email: user.email,
            password: user.password,
            email_confirm: true,
            user_metadata: user.user_metadata
        })

        if (error) {
            console.log(`⚠️  Información: ${error.message}`)
            // Si ya existe, intentamos actualizar sus metadatos para asegurar que tenga el rol
            if (error.message.includes('already registered')) {
                console.log('   Actualizando metadatos del usuario existente...')
                // Buscar el usuario para obtener su ID
                const { data: listData } = await supabase.auth.admin.listUsers()
                const existingUser = listData.users.find(u => u.email === user.email)

                if (existingUser) {
                    const { error: updateError } = await supabase.auth.admin.updateUserById(
                        existingUser.id,
                        { user_metadata: user.user_metadata }
                    )
                    if (updateError) console.error(`❌ Error actualizando: ${updateError.message}`)
                    else console.log('✅ Metadatos actualizados (Rol asignado)')

                    // IMPORTANTE: Mostrar ID para el seed
                    if (user.email === 'fisio@club.com') {
                        console.log(`\n📢 IMPORTANTE: ID DEL FISIO PARA SEED.SQL: ${existingUser.id}`)
                    }
                }
            }
        } else {
            console.log(`✅ Usuario creado exitosamente: ${user.email}`)
            if (user.email === 'fisio@club.com') {
                console.log(`\n📢 IMPORTANTE: ID DEL FISIO PARA SEED.SQL: ${data.user.id}`)
            }
        }
    }

    console.log('\n✨ Proceso finalizado. Ahora la app debería permitirte iniciar sesión.')
}

createUsers()
