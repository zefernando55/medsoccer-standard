import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

/**
 * API para crear usuarios de forma unificada
 * 
 * Esta API usa el service_role de Supabase para:
 * 1. Crear el usuario en auth.users
 * 2. Crear el perfil en profiles
 * 3. Crear el registro en staff o players (según el tipo)
 * 
 * Todo con el MISMO UUID para evitar inconsistencias.
 */

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            email,
            password,
            userType,      // 'staff' | 'player'
            role,          // Para staff: 'admin' | 'fisio' | 'medico' | 'readaptador'
            firstName,     // Nombre
            lastName,      // Apellido
            // Campos específicos de jugador
            number,
            position,
            birthDate,
            nationality,
            photo_url,
            organizationId // Organization ID for multi-tenancy
        } = body

        // Validaciones
        if (!email || !password) {
            return NextResponse.json(
                { error: 'Email y contraseña son requeridos' },
                { status: 400 }
            )
        }

        if (!userType || !['staff', 'player'].includes(userType)) {
            return NextResponse.json(
                { error: 'userType debe ser "staff" o "player"' },
                { status: 400 }
            )
        }

        if (!firstName) {
            return NextResponse.json(
                { error: 'El nombre es requerido' },
                { status: 400 }
            )
        }

        // Validaciones de entorno
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

        if (!supabaseUrl || !supabaseServiceKey) {
            console.error('Faltan variables de entorno de Supabase (URL o SERVICE_ROLE_KEY)')
            return NextResponse.json(
                { error: 'Error de configuración del servidor: faltan las claves de Supabase. Revisa el archivo .env.local' },
                { status: 500 }
            )
        }

        // Crear cliente con service_role (tiene permisos de admin)
        const supabaseAdmin = createClient(
            supabaseUrl,
            supabaseServiceKey,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        )

        // 1. Crear usuario en Supabase Auth
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true, // Auto-confirmar el email
            user_metadata: {
                full_name: `${firstName} ${lastName || ''}`.trim(),
                role: userType === 'staff' ? role : 'jugador'
            }
        })

        if (authError) {
            console.error('Error creating auth user:', authError)

            // Special case: user already exists in Auth (e.g., deleted from app but not from auth.users)
            // In this case, reuse the existing auth user and just re-create the profile/staff records.
            if (authError.message?.toLowerCase().includes('already registered') || authError.message?.toLowerCase().includes('already been registered')) {
                const { data: existingUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers()
                if (!listError) {
                    const existingAuthUser = existingUsers.users.find((u: any) => u.email?.toLowerCase() === email.toLowerCase())
                    if (existingAuthUser) {
                        // Update the password for the re-created user
                        await supabaseAdmin.auth.admin.updateUserById(existingAuthUser.id, { password })
                        // Continue with existing userId - fall through to profile/staff creation below
                        const userId = existingAuthUser.id

                        const profileRole = userType === 'staff' ? role : 'jugador'
                        await supabaseAdmin.from('profiles').upsert({
                            id: userId, email, full_name: `${firstName} ${lastName || ''}`.trim(),
                            role: profileRole, current_organization_id: organizationId || null
                        })

                        if (userType === 'staff') {
                            // Delete any stale staff row first, then re-insert
                            await supabaseAdmin.from('staff').delete().or(`id.eq.${userId},user_id.eq.${userId}`)
                            await supabaseAdmin.from('staff').insert({
                                id: userId, first_name: firstName, last_name: lastName || '',
                                email, role: role || 'fisio', organization_id: organizationId || null
                            })
                        }

                        if (organizationId) {
                            await supabaseAdmin.from('organization_members').upsert({
                                organization_id: organizationId, user_id: userId, role: profileRole
                            }, { onConflict: 'organization_id,user_id' })
                        }

                        return NextResponse.json({ success: true, userId, message: 'Usuario recuperado y creado correctamente', user: { id: userId, email, name: `${firstName} ${lastName || ''}`.trim(), role: profileRole } })
                    }
                }
            }

            return NextResponse.json(
                { error: authError.message },
                { status: 400 }
            )
        }

        const userId = authData.user.id

        // 2. Crear perfil en profiles (usa el mismo ID que auth.users)
        const profileRole = userType === 'staff' ? role : 'jugador'
        const { error: profileError } = await supabaseAdmin
            .from('profiles')
            .upsert({
                id: userId,
                email,
                full_name: `${firstName} ${lastName || ''}`.trim(),
                role: profileRole,
                current_organization_id: organizationId || null
            })

        if (profileError) {
            console.error('Error creating profile:', profileError)
            // Intentar eliminar el usuario de auth si falla el perfil
            await supabaseAdmin.auth.admin.deleteUser(userId)
            return NextResponse.json(
                { error: `Error creando perfil: ${profileError.message}` },
                { status: 500 }
            )
        }

        // 3. Crear registro en staff o players (con el MISMO ID)
        if (userType === 'staff') {
            const { error: staffError } = await supabaseAdmin
                .from('staff')
                .insert({
                    id: userId,  // MISMO ID que auth y profiles
                    first_name: firstName,
                    last_name: lastName || '',
                    email,
                    role: role || 'fisio',
                    organization_id: organizationId || null
                })

            if (staffError) {
                console.error('Error creating staff:', staffError)
                return NextResponse.json(
                    { error: `Error creando staff: ${staffError.message}` },
                    { status: 500 }
                )
            }
        } else {
            // Player
            const { error: playerError } = await supabaseAdmin
                .from('players')
                .insert({
                    // Para players, usamos un ID nuevo pero vinculamos con user_id
                    name: `${firstName} ${lastName || ''}`.trim(),
                    number: number || null,
                    position: position || null,
                    date_of_birth: birthDate || null,
                    user_id: userId,  // Vincular con el usuario de auth
                    photo_url: photo_url || null,
                    status: 'disponible',
                    organization_id: organizationId || null
                })

            if (playerError) {
                console.error('Error creating player:', playerError)
                return NextResponse.json(
                    { error: `Error creando jugador: ${playerError.message}` },
                    { status: 500 }
                )
            }
        }

        // 4. Create organization membership if organizationId provided
        if (organizationId) {
            const { error: memberError } = await supabaseAdmin
                .from('organization_members')
                .insert({
                    organization_id: organizationId,
                    user_id: userId,
                    role: profileRole
                })

            if (memberError) {
                console.error('Error creating organization membership:', memberError)
                return NextResponse.json(
                    { error: `Error creando membresía: ${memberError.message}` },
                    { status: 500 }
                )
            }
        }

        return NextResponse.json({
            success: true,
            userId,
            message: `${userType === 'staff' ? 'Staff' : 'Jugador'} creado correctamente`,
            user: {
                id: userId,
                email,
                name: `${firstName} ${lastName || ''}`.trim(),
                role: profileRole
            }
        })

    } catch (error) {
        console.error('Unexpected error:', error)
        const message = error instanceof Error ? error.message : 'Error inesperado'
        return NextResponse.json(
            { error: message },
            { status: 500 }
        )
    }
}
