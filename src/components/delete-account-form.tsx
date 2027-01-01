"use client";

import { useActionState, useState } from "react";
import { deleteAccount, type DeleteAccountState } from "@/app/account/actions";
import { DELETE_CONFIRMATION } from "@/lib/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Typing the word is the only friction: both stores want this easy to finish. */
export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(
    deleteAccount,
    {},
  );
  const [typed, setTyped] = useState("");

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm text-pretty">
        This removes your profile, challenges, check-ins and every reaction you
        sent, right away. Buddies lose access to your challenges. It can&apos;t be
        undone.
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm">Type {DELETE_CONFIRMATION} to confirm</Label>
        <Input
          id="confirm"
          name="confirm"
          autoComplete="off"
          autoCapitalize="characters"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      {state.error && (
        <p className="text-destructive text-sm" role="alert">{state.error}</p>
      )}
      <Button
        type="submit"
        variant="destructive"
        size="lg"
        className="self-start"
        disabled={pending || typed.trim().toUpperCase() !== DELETE_CONFIRMATION}
      >
        {pending ? "Deleting…" : "Delete my account"}
      </Button>
    </form>
  );
}
