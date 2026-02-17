import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function listUsers() {
    console.log('📋 Listando usuarios disponibles...\n')

    try {
        // Listar usuarios de auth
        const { data: { users }, error } = await supabase.auth.admin.listUsers()

        if (error) throw error

        console.log(`✅ Total de usuarios: ${users.length}\n`)

        users.forEach((user, index) => {
            console.log(`${index + 1}. Email: ${user.email}`)
            console.log(`   ID: ${user.id}`)
            console.log(`   Creado: ${user.created_at}`)
            console.log(`   Último login: ${user.last_sign_in_at || 'Nunca'}\n`)
        })

        // Buscar perfiles asociados
        const { data: profiles } = await supabase
            .from('profiles')
            .select('*')
            .limit(10)

        if (profiles && profiles.length > 0) {
            console.log('\n📊 Perfiles disponibles:')
            profiles.forEach(p => {
                console.log(`   - ${p.email} (${p.role})`)
            })
        }

    } catch (error: any) {
        console.error('❌ Error:', error.message)
    }
}

listUsers()
