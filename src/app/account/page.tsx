import { AccountHome, AccountNav } from "@/components/AccountViews";

export default function AccountPage() {
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">My account</h1>
        <AccountNav />
        <AccountHome />
      </div>
    </section>
  );
}
