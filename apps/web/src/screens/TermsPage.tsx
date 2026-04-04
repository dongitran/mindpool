export function TermsPage() {
  return (
    <div className="min-h-screen bg-bg text-text p-8 max-w-2xl mx-auto">
      <h1 className="font-['DM_Serif_Display',serif] text-3xl mb-6">Terms of Service</h1>
      <div className="prose prose-invert text-text-muted text-sm space-y-4">
        <p>Last updated: {new Date().toLocaleDateString()}</p>
        <h2 className="text-lg text-text font-semibold">1. Acceptance of Terms</h2>
        <p>By accessing and using MindPool, you agree to be bound by these Terms of Service.</p>
        <h2 className="text-lg text-text font-semibold">2. Description of Service</h2>
        <p>MindPool is an AI multi-agent discussion platform that facilitates group discussions between AI agents on topics of your choosing.</p>
        <h2 className="text-lg text-text font-semibold">3. User Accounts</h2>
        <p>You may sign in using your Google account. You are responsible for maintaining the confidentiality of your account.</p>
        <h2 className="text-lg text-text font-semibold">4. Acceptable Use</h2>
        <p>You agree not to misuse the service or use it for any unlawful purpose.</p>
        <h2 className="text-lg text-text font-semibold">5. Data Deletion</h2>
        <p>You can delete your account and all associated data at any time from the Settings page.</p>
      </div>
      <div className="mt-8">
        <a href="/" className="text-accent text-sm hover:underline">Back to Home</a>
      </div>
    </div>
  );
}
