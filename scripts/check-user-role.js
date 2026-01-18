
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

async function checkUser() {
    const email = 'doctor@club.com';
    console.log(`🔍 Buscando usuario: ${email}...`)

    // 1. Buscar en Auth Users
    const { data: { users }, error } = await supabase.auth.admin.listUsers()
    const authUser = users.find(u => u.email === email)

    if (!authUser) {
        console.log('❌ Usuario usuario no encontrado en Auth.')
        return
    }

    console.log('✅ Usuario encontrado en Auth:')
    console.log(`   ID: ${authUser.id}`)
    console.log(`   Metadata Role: ${authUser.user_metadata?.role}`)

    // 2. Buscar en Profiles
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single()

    if (profileError) {
        console.log(`❌ Error obteniendo perfil: ${profileError.message}`)
    } else {
        console.log('✅ Perfil en Base de Datos:')
        console.log(`   Role: ${profile.role}`)
    }
}

checkUser()
