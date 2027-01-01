"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { blockAuthor, reportContent } from "@/app/moderation/actions";
import { REPORT_REASONS, type ModerationTarget } from "@/lib/moderation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Step = "menu" | "report" | "block" | "done";

/**
 * Report something, or block the person behind it. Sits on every piece of
 * text one person can put in front of another.
 */
export function ModerationMenu({
  target,
  name,
  subject,
  leaveTo,
}: {
  target: ModerationTarget;
  /** Who wrote it, for the block copy. */
  name: string;
  /** What's being reported, e.g. "note" or "challenge". */
  subject: string;
  /** Where to go after blocking, when this page stops being visible. */
  leaveTo?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("menu");
  const [reason, setReason] = useState<string>(REPORT_REASONS[0].value);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toggle(next: boolean) {
    setOpen(next);
    if (next) {
      setStep("menu");
      setError(null);
      setDetails("");
    }
  }

  function report() {
    start(async () => {
      const res = await reportContent(target, reason, details);
      if (res.error) setError(res.error);
      else setStep("done");
    });
  }

  function block() {
    start(async () => {
      const res = await blockAuthor(target);
      if (res.error) return setError(res.error);
      setOpen(false);
      if (leaveTo) router.push(leaveTo);
    });
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground shrink-0"
          aria-label={`Report or block ${name}`}
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        {step === "menu" && (
          <div className="flex flex-col gap-1">
            <Button variant="ghost" size="lg" className="justify-start" onClick={() => setStep("report")}>
              <Flag aria-hidden /> Report this {subject}
            </Button>
            <Button variant="ghost" size="lg" className="text-destructive justify-start" onClick={() => setStep("block")}>
              <Ban aria-hidden /> Block {name}
            </Button>
          </div>
        )}

        {step === "report" && (
          <div className="flex flex-col gap-3">
            <Label htmlFor="report-reason">What&apos;s wrong with it?</Label>
            <Select id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </Select>
            <Textarea
              aria-label="Anything to add (optional)"
              placeholder="Anything to add? (optional)"
              maxLength={1000}
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
            <Button size="lg" onClick={report} disabled={pending}>
              {pending ? "Sending…" : "Send report"}
            </Button>
          </div>
        )}

        {step === "block" && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-pretty">
              Block {name}? Neither of you will see the other&apos;s challenges or
              reactions. If they were your buddy, your invite link changes too.
            </p>
            <Button variant="destructive" size="lg" onClick={block} disabled={pending}>
              {pending ? "Blocking…" : `Block ${name}`}
            </Button>
          </div>
        )}

        {step === "done" && (
          <p className="text-sm text-pretty" role="status">
            Thanks. We review reports within 24 hours. You can block {name} too if
            you&apos;d rather not hear from them.
          </p>
        )}

        {error && (
          <p className="text-destructive mt-2 text-sm" role="alert">{error}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
