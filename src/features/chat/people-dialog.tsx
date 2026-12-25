"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { inputStyles } from "@/components/ui/field";
import type { ChatPerson, ChatResult } from "@/server/chat/members";
import { addMemberAction, inviteAction, removeMemberAction } from "./actions";

const OFFLINE = "We couldn’t confirm it. Check your connection and press again.";

/** The window opens at once; who is in it takes a moment to ask, and comes in as `children`. */
export function PeopleDialog({ projectId, children }: { projectId: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <Dialog title="Who’s on this shoot?" onClose={() => router.replace(`/chats/${projectId}`)}>
      <p className="mt-2 mb-3.5">They’ll see the whole chat and every photo in it, and can shoot with the team’s images.</p>
      {children}
    </Dialog>
  );
}

type Props = {
  projectId: string;
  me: string;
  people: ChatPerson[];
  invited: string[];
  seats: number;
  canManage: boolean;
  isAdmin: boolean;
};

export function PeopleList({ projectId, me, people, invited, seats, canManage, isAdmin }: Props) {
  const [error, setError] = useState<string>();
  const onTeam = people.filter((person) => person.role !== "No longer on the team").length;

  return (
    <>
      <ul>
        {people.map((person) => (
          <PersonRow
            key={person.userId}
            projectId={projectId}
            person={person}
            isMe={person.userId === me}
            canRemove={canManage || person.userId === me}
            onError={setError}
          />
        ))}
        {invited.map((email) => (
          <li key={email} className="flex items-center gap-3 border-t-[1.5px] border-edge py-2.5">
            <Avatar person={{ id: email, name: email }} className="size-10.5" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{email}</span>
              <span className="text-sm">Invite sent</span>
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <p className="mt-3 text-sm">Team admins can open every chat.</p>
      {isAdmin ? (
        <InviteForm projectId={projectId} note={`An invite takes one of your team’s places. ${onTeam} of ${seats} are used.`} />
      ) : (
        <p className="mt-4 ml-6 text-sm">Someone new? Ask a team admin to invite them.</p>
      )}
    </>
  );
}

type RowProps = {
  projectId: string;
  person: ChatPerson;
  isMe: boolean;
  canRemove: boolean;
  onError: (message: string | undefined) => void;
};

function PersonRow({ projectId, person, isMe, canRemove, onError }: RowProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { userId, inChat } = person;

  function flip() {
    startTransition(async () => {
      const act = inChat ? removeMemberAction : addMemberAction;
      const result = await act({ projectId, userId }).catch((): ChatResult => ({ ok: false, message: OFFLINE }));
      onError(result.ok ? undefined : result.message);
      if (result.ok && isMe && inChat) router.push("/chats");
    });
  }

  return (
    <li className="flex items-center gap-3 border-t-[1.5px] border-edge py-2.5">
      <Avatar person={{ id: userId, name: person.name }} className="size-10.5" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{isMe ? "You" : person.name}</span>
        <span className="text-sm">{person.role}</span>
      </span>
      {inChat && !canRemove ? (
        <span className="px-3 font-semibold">In the chat</span>
      ) : (
        <Button
          variant="secondary"
          disabled={pending}
          onClick={flip}
          aria-label={inChat ? (isMe ? "Leave the chat" : `Remove ${person.name}`) : `Add ${isMe ? "yourself" : person.name}`}
          className="min-w-26"
        >
          {pending ? "One moment" : inChat ? (isMe ? "Leave" : "Remove") : "Add"}
        </Button>
      )}
    </li>
  );
}

function InviteForm({ projectId, note }: { projectId: string; note: string }) {
  const [email, setEmail] = useState("");
  const [answer, setAnswer] = useState<{ ok: boolean; message: string }>();
  const [pending, startTransition] = useTransition();

  function invite(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const result = await inviteAction({ projectId, email }).catch((): ChatResult => ({ ok: false, message: OFFLINE }));
      setAnswer(result.ok ? { ok: true, message: `Invite sent to ${email}.` } : result);
      if (result.ok) setEmail("");
    });
  }

  return (
    <form onSubmit={invite} noValidate className="mt-4">
      <label htmlFor="invite" className="mb-1.5 block font-semibold">
        Not on the team yet? Invite by email
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="invite"
          type="email"
          value={email}
          autoComplete="off"
          placeholder="name@company.com"
          aria-invalid={answer?.ok === false}
          aria-describedby="invite-note"
          onChange={(event) => setEmail(event.target.value)}
          className={`${inputStyles} flex-[1_1_12.5rem]`}
        />
        <Button type="submit" disabled={pending || !email.trim()} className="min-h-13.5">
          {pending ? "Sending" : "Send invite"}
        </Button>
      </div>
      <p id="invite-note" role="status" className={`mt-2.5 ml-6 text-sm ${answer?.ok === false ? "font-medium text-danger" : ""}`}>
        {answer?.message ?? note}
      </p>
    </form>
  );
}
