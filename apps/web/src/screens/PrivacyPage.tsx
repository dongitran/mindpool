export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-bg text-text p-8 max-w-2xl mx-auto">
      <h1 className="font-['DM_Serif_Display',serif] text-3xl mb-6">Privacy Policy</h1>
      <div className="prose prose-invert text-text-muted text-sm space-y-4">
        <p>Last updated: {new Date().toLocaleDateString()}</p>
        <h2 className="text-lg text-text font-semibold">1. Information We Collect</h2>
        <p>When you sign in with Google, we collect your name, email address, and profile picture. This information is used solely to identify you within the application.</p>
        <h2 className="text-lg text-text font-semibold">2. How We Use Your Information</h2>
        <p>Your information is used to provide and improve the MindPool service, including personalizing your experience and storing your conversation history.</p>
        <h2 className="text-lg text-text font-semibold">3. Data Storage</h2>
        <p>Your data is stored securely. Conversation content and meeting data are associated with your account and are not shared with third parties.</p>
        <h2 className="text-lg text-text font-semibold">4. Data Deletion</h2>
        <p>You can delete your account and all associated data at any time from Settings. This action is irreversible and will permanently remove all your pools, conversations, and settings.</p>
        <h2 className="text-lg text-text font-semibold">5. Cookies</h2>
        <p>We use a session cookie to keep you logged in. This cookie is HTTP-only and secure in production.</p>
      </div>
      <div className="mt-8">
        <a href="/" className="text-accent text-sm hover:underline">Back to Home</a>
      </div>
    </div>
  );
}
