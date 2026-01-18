import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
    try {
        const { record } = await req.json()

        // 1. Initialize Supabase Client
        const supabaseClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )

        // 2. Get Recipient Push Token
        const { data: profile, error: profileError } = await supabaseClient
            .from('profiles')
            .select('expo_push_token')
            .eq('id', record.recipient_id)
            .single()

        if (profileError || !profile?.expo_push_token) {
            console.error('Error fetching push token or no token found:', profileError)
            return new Response(JSON.stringify({ error: 'No push token' }), { status: 400 })
        }

        // 3. Prepare Notification
        const message = {
            to: profile.expo_push_token,
            sound: 'default',
            title: record.title,
            body: record.message || '',
            data: {
                id: record.id,
                action_type: record.action_type,
                action_id: record.action_id
            },
        }

        // 4. Send to Expo
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(message),
        })

        const result = await response.json()
        console.log('Expo Result:', result)

        return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } })
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }
})
