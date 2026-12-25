import { ChatsTable } from "@/features/home/chats-table";

export default function ChatsLoading() {
  return (
    <div aria-busy>
      <ChatsTable chats={[]} people={{}} isWaiting />
    </div>
  );
}
