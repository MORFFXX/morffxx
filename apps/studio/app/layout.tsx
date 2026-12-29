import "./style.css";
import type { ReactNode } from "react";
export const metadata = { title: "morffxx Studio" };
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
