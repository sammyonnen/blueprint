import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const adminClient = createClient(supabaseUrl, supabaseServiceKey)

    const { token, password } = await req.json()

    if (!token || !password) {
      return new Response(JSON.stringify({ error: 'Token and password are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (password.length < 6) {
      return new Response(JSON.stringify({ error: 'Password must be at least 6 characters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Validate token
    const { data: tokenData, error: tokenError } = await adminClient
      .from('customer_signup_tokens')
      .select('*, customers!inner(id, first_name, last_name, email)')
      .eq('token', token)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle()

    if (tokenError || !tokenData) {
      return new Response(JSON.stringify({ error: 'Invalid or expired signup link' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const customer = tokenData.customers as any
    let userId: string

    // Try to create auth user
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email: tokenData.email,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: customer.first_name,
        last_name: customer.last_name
      }
    })

    if (createError) {
      // If user already exists, look them up and update their password
      if (createError.message?.includes('already been registered') || (createError as any).code === 'email_exists') {
        console.log('User already exists, looking up by email:', tokenData.email)
        
        const { data: { users }, error: listError } = await adminClient.auth.admin.listUsers()
        
        if (listError) {
          console.error('Error listing users:', listError)
          return new Response(JSON.stringify({ error: 'Failed to look up existing account' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        
        const existingUser = users?.find(u => u.email === tokenData.email)
        
        if (!existingUser) {
          return new Response(JSON.stringify({ error: 'Could not find existing account' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        
        // Update the existing user's password
        const { error: updateError } = await adminClient.auth.admin.updateUserById(existingUser.id, {
          password,
          email_confirm: true,
          user_metadata: {
            first_name: customer.first_name,
            last_name: customer.last_name
          }
        })
        
        if (updateError) {
          console.error('Error updating user password:', updateError)
          return new Response(JSON.stringify({ error: 'Failed to update account password' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        
        userId = existingUser.id
      } else {
        console.error('Error creating user:', createError)
        return new Response(JSON.stringify({ error: createError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
    } else {
      userId = newUser.user.id
    }

    // Link customer record to auth user
    const { error: linkError } = await adminClient
      .from('customers')
      .update({ auth_user_id: userId })
      .eq('id', tokenData.customer_id)

    if (linkError) {
      console.error('Error linking customer:', linkError)
    }

    // Assign 'customer' role (upsert to avoid duplicates)
    const { error: roleError } = await adminClient
      .from('user_roles')
      .upsert(
        { user_id: userId, role: 'customer' },
        { onConflict: 'user_id,role' }
      )

    if (roleError) {
      // If upsert fails, try insert and ignore duplicate
      const { error: insertError } = await adminClient
        .from('user_roles')
        .insert({ user_id: userId, role: 'customer' })
      
      if (insertError && !insertError.message?.includes('duplicate')) {
        console.error('Error assigning role:', insertError)
      }
    }

    // Mark token as used
    await adminClient
      .from('customer_signup_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('id', tokenData.id)

    return new Response(JSON.stringify({ 
      success: true,
      email: tokenData.email
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
