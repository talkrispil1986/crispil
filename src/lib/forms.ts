import { startTransition, type FormEvent } from "react";

// React מאפס טופס אחרי שליחה דרך action, גם כשחוזרת שגיאה, וכך נמחק מה שהוקלד.
// שליחה דרך onSubmit שומרת את הערכים בטופס עד שהשמירה מצליחה (ואז הטופס נטען מחדש לפי updatedAt).
// לשימוש ברכיבי לקוח בלבד.
export function submitWithoutReset(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}
