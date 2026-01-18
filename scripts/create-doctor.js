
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
    process.exit(1)
}

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

const doctor = {
    email: 'medico@club.com',
    password: 'Medico123!',
    user_metadata: { role: 'medico', full_name: 'Dr. Fernando' }
}

async function createDoctor() {
    console.log('🚀 Creando usuario médico...')

    const { data, error } = await supabase.auth.admin.createUser({
        email: doctor.email,
        password: doctor.password,
        email_confirm: true,
        user_metadata: doctor.user_metadata
    })

    if (error) {
        if (error.message.includes('already registered')) {
            console.log('User already exists, updating role...')
            const { data: listData } = await supabase.auth.admin.listUsers()
            const existingUser = listData.users.find(u => u.email === doctor.email)
            if (existingUser) {
                await supabase.auth.admin.updateUserById(existingUser.id, {
                    user_metadata: doctor.user_metadata
                })
                console.log('✅ Rol médico actualizado para usuario existente.')
            }
        } else {
            console.error('❌ Error creating user:', error)
        }
    } else {
        console.log('✅ Usuario médico creado exitosamente.')
    }
}

createDoctor()
