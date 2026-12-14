import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0b0f17] px-4">
      <div className="max-w-md text-center rounded-2xl border border-[#253047] bg-[#121826] p-8">
        <p className="text-4xl font-extrabold text-red-400 mb-2">403</p>
        <h1 className="text-lg font-bold text-[#e6edf7] mb-2">Access Denied</h1>
        <p className="text-sm text-[#8b9bb4] mb-6">
          Your current role does not have permission to view this page or perform this action.
        </p>
        <Link
          href="/"
          className="inline-block rounded-lg bg-[#192235] border border-[#253047] px-4 py-2 text-sm font-semibold text-[#e6edf7] hover:border-amber-500"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
