
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Error: Faltan variables de entorno')
    process.exit(1)
}

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function fixAdminProfile() {
    console.log('🔧 Sincronizando perfil de Admin...')

    const email = 'admin@club.com'

    // 1. Obtener ID del usuario de Auth
    const { data: { users }, error } = await supabase.auth.admin.listUsers()
    if (error) {
        console.error('❌ Error listando usuarios:', error.message)
        return
    }

    const adminAuth = users.find(u => u.email === email)

    if (!adminAuth) {
        console.error('❌ Usuario admin@club.com no encontrado en Auth. Ejecuta create-users.js primero.')
        return
    }

    console.log(`👤 Auth ID encontrado: ${adminAuth.id}`)

    // 2. Verificar/Actualizar tabla profiles
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', adminAuth.id)
        .single()

    if (profileError && profileError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('❌ Error consultando profiles:', profileError.message)
        // Intentaremos update/insert de todas formas
    }

    const updates = {
        id: adminAuth.id,
        email: email,
        full_name: 'Administrador',
        role: 'admin', // ESTO ES LO CRÍTICO
        updated_at: new Date()
    }

    // Upsert para asegurar que existe y tiene el rol correcto
    const { error: upsertError } = await supabase
        .from('profiles')
        .upsert(updates)

    if (upsertError) {
        console.error('❌ Error actualizando tabla profiles:', upsertError.message)
    } else {
        console.log('✅ Tabla PROFILES actualizada correctamente.')
        console.log('   Ahora el RLS debería permitir acceso al Admin.')
    }
}

fixAdminProfile()
