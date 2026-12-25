"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { inputStyles } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import type { TeamInvite, TeamMember } from "@/server/auth/members";
import type { Team, TeamResult } from "@/server/team/team";
import {
  cancelInviteAction,
  changeRoleAction,
  inviteTeammateAction,
  removeTeammateAction,
  resendInviteAction,
} from "./actions";

type Answer = { ok: boolean; message: string };
const OFFLINE: TeamResult = { ok: false, message: "We couldn’t confirm it. Check your connection and press again." };

/** Runs one change at a time and turns its result into a sentence for the screen. */
function useChange(tell: (answer: Answer) => void) {
  const [pending, startTransition] = useTransition();
  const run = (change: () => Promise<TeamResult>, done: string, after?: () => void) => {
    if (pending) return;
    startTransition(async () => {
      const result = await change().catch(() => OFFLINE);
      tell(result.ok ? { ok: true, message: done } : result);
      if (result.ok) after?.();
    });
  };
  return { pending, run };
}

export function TeamList({ team, me, isAdmin }: { team: Team; me: string; isAdmin: boolean }) {
  const [answer, setAnswer] = useState<Answer>();
  return (
    <div className="max-w-205">
      <ul>
        {team.members.map((member, index) => (
          <MemberRow key={member.userId} member={member} index={index} isMe={member.userId === me} isAdmin={isAdmin} tell={setAnswer} />
        ))}
        {team.invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} isAdmin={isAdmin} tell={setAnswer} />
        ))}
      </ul>
      <p role="status" className={cn("mt-3 min-h-6", answer?.ok === false && "font-semibold text-danger")}>
        {answer?.message}
      </p>
      {isAdmin ? <InviteForm tell={setAnswer} /> : <p>Someone new? Ask a team admin to invite them.</p>}
    </div>
  );
}

const row = "flex animate-rise flex-wrap items-center gap-x-3.5 gap-y-2 border-b-[1.5px] border-edge py-3";

type MemberRowProps = {
  member: TeamMember;
  index: number;
  isMe: boolean;
  isAdmin: boolean;
  tell: (answer: Answer) => void;
};

function MemberRow({ member, index, isMe, isAdmin, tell }: MemberRowProps) {
  const [asking, setAsking] = useState(false);
  const { pending, run } = useChange(tell);
  const { userId, name, email } = member;

  return (
    <li className={row} style={{ animationDelay: `${index * 0.05}s` }}>
      <Avatar person={{ id: userId, name }} className="size-12 text-base" />
      <div className="min-w-0 flex-[1_1_9rem]">
        <p className="truncate font-semibold">{isMe ? "You" : name}</p>
        <p className="truncate text-sm">{email}</p>
      </div>
      {isAdmin && !isMe ? (
        <div className="flex gap-2">
          <select
            aria-label={`Role of ${name}`}
            value={member.isAdmin ? "admin" : "member"}
            disabled={pending}
            onChange={(event) => {
              const makeAdmin = event.target.value === "admin";
              run(
                () => changeRoleAction({ userId, isAdmin: makeAdmin }),
                `${name} is now ${makeAdmin ? "an admin" : "a member"}.`,
              );
            }}
            className={cn(inputStyles, "min-h-11.5 w-auto py-0")}
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </select>
          <Button variant="secondary" disabled={pending} aria-label={`Remove ${name}`} onClick={() => setAsking(true)}>
            Remove
          </Button>
        </div>
      ) : (
        <span className="px-3 font-semibold">{member.isAdmin ? "Admin" : "Member"}</span>
      )}

      {asking && (
        <Dialog title={`Remove ${name}?`} onClose={() => setAsking(false)}>
          <p className="mt-2 mb-5">
            They can’t open the team’s chats any more. Their photos and messages stay where they are.
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Keep them
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                run(() => removeTeammateAction({ userId }), `${name} is no longer on the team.`, () => setAsking(false))
              }
            >
              {pending ? "Removing" : "Remove from the team"}
            </Button>
          </div>
        </Dialog>
      )}
    </li>
  );
}

type InviteRowProps = { invite: TeamInvite; isAdmin: boolean; tell: (answer: Answer) => void };

function InviteRow({ invite: { id, email }, isAdmin, tell }: InviteRowProps) {
  const { pending, run } = useChange(tell);
  return (
    <li className={row}>
      <Avatar person={{ id: email, name: email }} className="size-12 text-base opacity-60" />
      <div className="min-w-0 flex-[1_1_9rem]">
        <p className="truncate font-semibold">{email}</p>
        <p className="text-sm">Invite sent, not accepted yet</p>
      </div>
      {isAdmin && (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={pending}
            aria-label={`Send the invite to ${email} again`}
            onClick={() => run(() => resendInviteAction({ invitationId: id }), `A new invite is on its way to ${email}.`)}
          >
            Send again
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            aria-label={`Cancel the invite to ${email}`}
            onClick={() => run(() => cancelInviteAction({ invitationId: id }), `The invite to ${email} no longer works.`)}
          >
            Cancel
          </Button>
        </div>
      )}
    </li>
  );
}

function InviteForm({ tell }: { tell: (answer: Answer) => void }) {
  const [email, setEmail] = useState("");
  const { pending, run } = useChange(tell);

  function invite(event: FormEvent) {
    event.preventDefault();
    run(() => inviteTeammateAction({ email }), `Invite sent to ${email}.`, () => setEmail(""));
  }

  return (
    <form onSubmit={invite} noValidate className="mt-4">
      <label htmlFor="team-invite" className="mb-1.5 block font-semibold">
        Invite someone to the team
      </label>
      <div className="flex flex-wrap gap-2.5">
        <input
          id="team-invite"
          type="email"
          value={email}
          autoComplete="off"
          placeholder="name@company.com"
          onChange={(event) => setEmail(event.target.value)}
          className={cn(inputStyles, "w-auto flex-[1_1_14rem]")}
        />
        <Button type="submit" disabled={pending || !email.trim()} className="min-h-13.5">
          {pending ? "Sending" : "Send invite"}
        </Button>
      </div>
    </form>
  );
}
