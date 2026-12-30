import { ContessaLogoPulse } from "@/components/crm/contessa-loader";

export default function RootLoading() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#faf8f5]">
      <ContessaLogoPulse />
    </div>
  );
}
