// =============================================================================
// CONFIGURATION FILE
// =============================================================================
// INSTRUCTIONS:
// 1. Copy this file and rename it to: config.js
// 2. Replace the placeholder values below with your real Supabase credentials.
// 3. Never commit config.js to GitHub. It is already listed in .gitignore.
//
// WHERE TO FIND YOUR CREDENTIALS:
// - Go to https://supabase.com and open your project.
// - Click "Project Settings" in the left sidebar.
// - Click "API".
// - Copy "Project URL" → paste it as SUPABASE_URL below.
// - Copy "anon public" key → paste it as SUPABASE_ANON_KEY below.
//
// IMPORTANT SECURITY NOTES:
// - Only use the "anon public" key here. NEVER use the "service_role" key.
// - The anon key is safe to include in frontend code when RLS is enabled.
// =============================================================================

const APP_CONFIG = {
  SUPABASE_URL: "YOUR_SUPABASE_PROJECT_URL",
  // Example: 'https://xyzabcdefg.supabase.co'

  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_PUBLIC_KEY"
  // Example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
}
