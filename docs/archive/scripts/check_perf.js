const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function check() {
  const { data, error } = await supabase.from('performance_test_results').select('*').limit(20);
  console.log('perf_test_types:', [...new Set((data||[]).map(d => d.test_type_name))]);
}
check();
