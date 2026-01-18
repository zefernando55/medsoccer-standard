
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function fixAdmin() {
    console.log('🔧 Reparando usuario Admin...')

    const email = 'admin@club.com'
    const newPassword = 'Admin123!'

    // 1. Buscar usuario
    const { data: { users }, error } = await supabase.auth.admin.listUsers()
    const adminUser = users.find(u => u.email === email)

    if (adminUser) {
        console.log(`👤 Usuario encontrado: ${adminUser.id}`)

        // 2. Actualizar password y metadata
        const { data, error: updateError } = await supabase.auth.admin.updateUserById(
            adminUser.id,
            {
                password: newPassword,
                user_metadata: { role: 'admin', full_name: 'Administrador' },
                email_confirm: true
            }
        )

        if (updateError) {
            console.error(`❌ Error actualizando admin: ${updateError.message}`)
        } else {
            console.log('✅ Admin actualizado correctamente:')
            console.log(`   Email: ${email}`)
            console.log(`   Password: ${newPassword}`)
            console.log(`   Rol: ${data.user.user_metadata.role}`)
        }
    } else {
        // Crear si no existe
        console.log('👤 Usuario no encontrado. Creando nuevo...')
        const { data, error: createError } = await supabase.auth.admin.createUser({
            email,
            password: newPassword,
            email_confirm: true,
            user_metadata: { role: 'admin', full_name: 'Administrador' }
        })

        if (createError) {
            console.error(`❌ Error creando admin: ${createError.message}`)
        } else {
            console.log('✅ Admin creado correctamente')
        }
    }
}

fixAdmin()
