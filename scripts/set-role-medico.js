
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

async function setRole() {
    console.log('🔄 Cambiando rol de admin@club.com a medico...')

    // 1. Obtener ID del usuario admin
    const { data: { users }, error } = await supabase.auth.admin.listUsers()
    const adminUser = users.find(u => u.email === 'admin@club.com')

    if (!adminUser) {
        console.error('❌ No se encontró el usuario admin@club.com')
        return
    }

    // 2. Actualizar metadatos del usuario (Auth)
    const { error: updateError } = await supabase.auth.admin.updateUserById(
        adminUser.id,
        { user_metadata: { role: 'medico', full_name: 'Dr. Admin (Test)' } }
    )

    if (updateError) {
        console.error('❌ Error updating auth metadata:', updateError)
    } else {
        console.log('✅ Auth metadata updated.')
    }

    // 3. Actualizar tabla profiles (DB)
    const { error: profileError } = await supabase
        .from('profiles')
        .update({ role: 'medico' })
        .eq('id', adminUser.id)

    if (profileError) {
        console.error('❌ Error updating profile:', profileError)
    } else {
        console.log('✅ Profile table updated to role: medico')
    }
}

setRole()
