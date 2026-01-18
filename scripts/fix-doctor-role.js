
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

// Configurar dotenv para leer .env.local
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function fixDoctorRole() {
    const email = 'doctor@club.com';
    console.log(`🛠️  Corrigiendo rol para: ${email}...`)

    // 1. Obtener ID del usuario
    const { data: { users } } = await supabase.auth.admin.listUsers()
    const user = users.find(u => u.email === email)

    if (!user) {
        console.error('❌ Usuario no encontrado.')
        return
    }

    // 2. Actualizar Auth Metadata
    console.log('   Actualizando Auth Metadata...')
    const { error: authError } = await supabase.auth.admin.updateUserById(
        user.id,
        { user_metadata: { role: 'medico', full_name: 'Dr. Usuario' } }
    )
    if (authError) console.error(`❌ Error Auth: ${authError.message}`)

    // 3. Actualizar Profile en DB
    console.log('   Actualizando Profile en DB...')
    const { error: dbError } = await supabase
        .from('profiles')
        .update({ role: 'medico' })
        .eq('id', user.id)

    if (dbError) {
        console.error(`❌ Error DB: ${dbError.message}`)
        console.log('⚠️  POSIBLE CAUSA: ¿Ejecutaste el script SQL update_role_constraint.sql?')
        console.log('   Si falla por "check constraint", primero debes aplicar la migración SQL.')
    } else {
        console.log('✅ Rol actualizado correctamente a "medico".')
        console.log('🚀 Ahora intenta iniciar sesión nuevamente.')
    }
}

fixDoctorRole()
