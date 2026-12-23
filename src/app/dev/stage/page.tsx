import { ArmDemo } from "@/components/demos/arm-demo";
import { DriveDemo } from "@/components/demos/drive-demo";
import { PidDemo } from "@/components/demos/pid-demo";

export default function StageDevPage() {
  return (
    <main className="mx-auto flex w-full max-w-[880px] flex-col gap-12 px-4 py-12">
      <h1 className="display text-3xl">Stage kit</h1>
      <DriveDemo caption="Set each wheel's speed. The robot circles a point on the line through its axle." />
      <ArmDemo caption="Drag the blue dot. The faint arm is the other pose that reaches it." />
      <PidDemo caption="Raise P until it overshoots, then add D to calm it down." />
    </main>
  );
}
