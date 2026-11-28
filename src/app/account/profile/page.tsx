import { AccountNav, AccountView } from "@/components/AccountViews";

export default function ProfilePage() {
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">Edit profile</h1>
        <AccountNav />
        <div className="mt-8"><AccountView /></div>
      </div>
    </section>
  );
}
