import NewSessionClientShell from './NewSessionClientShell'

// This page is intentionally a thin shell with NO server-side DB queries.
// All data is fetched client-side to ensure instant navigation.
// Previously, this page had 9+ Supabase queries which caused 6-7 second load times.
export default function NewSessionPage() {
    return <NewSessionClientShell />
}
