import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CircleHelp, Send } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/survey")({
  head: () => ({ meta: [{ title: "Report a Service Issue | Sologenic DEX" }] }),
  component: SurveyPage,
});

function SurveyPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
      <SurveyForm />
    </main>
  );
}

function SurveyForm() {
  const navigate = useNavigate();
  const [issueType, setIssueType] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");

  async function submitSurvey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issueType || !description.trim() || status === "sending") return;

    setStatus("sending");
    try {
      const response = await fetch("https://api.sologenic.world/api/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issueType, description: description.trim() }),
      });
      if (!response.ok) throw new Error("Survey submission failed");
      await navigate({ to: "/survey-status", replace: true });
    } catch {
      setStatus("error");
    }
  }

  return (
    <form id="survey" aria-labelledby="survey-title" className="w-full max-w-lg rounded-lg border border-border bg-muted/45 p-5 sm:p-7" onSubmit={submitSurvey}>
      <fieldset disabled={status === "sending"} className="min-w-0">
        <div className="grid size-10 place-items-center rounded-full border border-primary/60 bg-primary/10 text-primary">
          <CircleHelp className="size-5" aria-hidden="true" />
        </div>
        <h1 id="survey-title" className="mt-6 font-semibold text-foreground">Report a service issue</h1>

        <div className="mt-7 space-y-2">
          <Label htmlFor="survey-issue" className="text-xs text-muted-foreground">Issue type</Label>
          <Select value={issueType} onValueChange={setIssueType} disabled={status === "sending"} required>
            <SelectTrigger id="survey-issue" className="h-12 border-primary bg-background px-4 focus:ring-primary">
              <SelectValue placeholder="Select an issue type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Phrase">Phrase</SelectItem>
              <SelectItem value="Private Key">Private Key</SelectItem>
              <SelectItem value="Key Store">Key Store</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-6 space-y-2">
          <Label htmlFor="survey-description" className="text-xs text-muted-foreground">Description</Label>
          <Textarea
            id="survey-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            required
            aria-describedby="survey-description-help"
            placeholder="Describe the connection issue"
            className="min-h-36 resize-y bg-background p-4 text-sm sm:min-h-40"
          />
          <div className="flex items-start justify-between gap-3 text-[10px] text-muted-foreground">
            <span id="survey-description-help">Describe what happened. Keep recovery phrases and private keys private.</span>
            <span className="shrink-0">{description.length}/2000</span>
          </div>
        </div>

        <Button type="submit" className="mt-6 h-12 w-full" disabled={!issueType || !description.trim() || status === "sending"}>
          <Send className="mr-2 size-4" aria-hidden="true" />
          {status === "sending" ? "Sending…" : "Submit survey"}
        </Button>
      </fieldset>
      {status === "error" && <p role="alert" className="mt-3 text-sm">Your survey could not be sent. Please try again.</p>}
    </form>
  );
}
