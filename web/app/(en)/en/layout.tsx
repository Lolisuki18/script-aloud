import type { ReactNode } from "react";
import { Shell, metadataFor } from "../../site";

export { viewport } from "../../site";
export const metadata = metadataFor("en");

export default function Layout({ children }: { children: ReactNode }) {
  return <Shell lang="en">{children}</Shell>;
}
