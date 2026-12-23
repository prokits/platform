import { notFound } from "next/navigation";
import { type ReactNode } from "react";

/** Pages under /dev are workbenches for building the course. They do not exist in a production build. */
export default function DevLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
