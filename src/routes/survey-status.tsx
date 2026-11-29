import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const Route = createFileRoute("/survey-status")({
  head: () => ({ meta: [{ title: "Survey Status | Sologenic DEX" }] }),
  component: SurveyStatus,
});

function SurveyStatus() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
      <section aria-labelledby="survey-status-title" className="w-full max-w-md rounded-lg border border-border bg-card p-8 text-center shadow-2xl shadow-background/40">
        <div className="mx-auto grid size-16 place-items-center rounded-full border border-primary/60 bg-primary/10 text-primary">
          <Clock className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 text-sm font-medium text-primary">Pending</p>
        <h1 id="survey-status-title" className="mt-2 text-2xl font-semibold">Kindly check your information and try again, if it persist contact support team</h1>
        <p className="mt-3 text-sm text-muted-foreground">Error</p>
        <Link to="/" className={buttonVariants({ variant: "secondary", className: "mt-7" })}>
          Return to homepage
        </Link>
      </section>
    </main>
  );
}
