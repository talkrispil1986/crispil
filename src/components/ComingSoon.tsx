import { Icon, type IconName } from "@/components/Icon";

// מסך זמני לקטגוריה שמופיעה בתפריט ועוד לא אופיינה ונבנתה.
export function ComingSoon({ title, icon, about }: { title: string; icon: IconName; about: string }) {
  return (
    <>
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="mt-8 flex flex-col items-center rounded-2xl border border-ink/10 bg-white px-6 py-16 text-center shadow-sm">
        <span className="rounded-2xl bg-petrol/10 p-4 text-petrol">
          <Icon name={icon} className="h-8 w-8" />
        </span>
        <p className="mt-5 text-lg font-semibold">המסך הזה בבנייה</p>
        <p className="mt-2 max-w-md text-ink/60">{about}</p>
      </div>
    </>
  );
}
