import { Order, Sort } from "@/components/lesson";

/** Development page for the question types that are not multiple choice. */
export default function Page() {
  return (
    <main className="prose mx-auto flex max-w-[720px] flex-col gap-16 px-5 py-14">
      <Order
        code
        lines={["while robot.range() > 0.20:", "    robot.drive(0.25, 0)", "    sleep(0.02)", "robot.stop()"]}
        explain="The loop keeps driving while the wall is further than 20 cm. The stop comes after the loop, so it runs once the wall is close."
      >
        Put the lines in order so the rover drives up to the wall and stops 20 cm from it.
      </Order>

      <Order lines={["Read the distance sensor", "Compare it with 20 cm", "Set the wheel speeds", "Wait a moment, then repeat"]}>
        Put one pass of the robot&rsquo;s loop in order.
      </Order>

      <Sort
        buckets={["Senses", "Decides", "Acts"]}
        items={[
          { text: "Bump switch", bucket: "Senses" },
          { text: "Wheel motor", bucket: "Acts" },
          { text: "Camera", bucket: "Senses" },
          { text: "The program", bucket: "Decides" },
          { text: "Gripper", bucket: "Acts" },
          { text: "Wheel encoder", bucket: "Senses" },
        ]}
        explain="Sensors turn the world into numbers, the program turns numbers into decisions, and actuators turn decisions into motion."
      >
        Sort each part of the rover by its job in the loop.
      </Sort>
    </main>
  );
}
